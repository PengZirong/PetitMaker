// Compare actual GLSL with the exhaustive nine-site search from R55.
// Run on the candidate checkout with Chromium + Playwright. No Vite server needed.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'

const path = 'src/view/map3d/water/material.ts'
const original = execFileSync('git', ['show', 'bd41d96b:' + path], { encoding: 'utf8' })
const current = readFileSync(path, 'utf8')
function extract(source, signature) {
  const start = source.indexOf(signature)
  const end = source.indexOf('\n}', source.indexOf('vec4 riverCells(', start))
  assert(start >= 0 && end > start, signature)
  return source.slice(start, end + 2)
}
const previous = extract(original, 'vec4 riverCells(').replace('riverCells(', 'exhaustive(')
const candidate = extract(current, 'vec2 riverSite(').replace('vec2 id =', 'visits++; vec2 id =')
  .replace('vec2 samplePoint =', 'motions++; vec2 samplePoint =')
assert(candidate.includes('visits++') && candidate.includes('motions++'))
// Exercise the real post-Lambert bodies independently of the game's lighting.
const direction = readFileSync('src/view/map3d/render-profiles/daylight.ts', 'utf8').match(/direction: \[([^\]]+)\]/)[1]
const coords = readFileSync('src/view/map3d/geometry/coords.ts', 'utf8')
const recess = coords.match(/export const WATER_RECESS\s*=\s*(\d+\.\d+);/)?.[1]
assert(recess, 'Expected the shared water recess in world coordinates')
const slab = coords.match(/export const GROUND_SLAB_Y\s*=\s*(\d+\.\d+);/)?.[1]
assert(slab, 'Expected the shared slab height in world coordinates')
function block(name) {
  const code = current.split('const ' + name + ' = /* glsl */ `')[1].split('\n`;')[0]
  const glsl = code.replaceAll("${daylight.direction.join(',')}", direction)
    .replaceAll('${WATER_RECESS}', recess)
    .replaceAll('${GROUND_SLAB_Y}', slab)
  assert(!glsl.includes('${'), 'Unresolved shader expression in ' + name)
  return glsl
}
const optics = ['spillColour','bedFunctions','water','fall'].map(block)
// If a larger support is introduced, review the pruning rule and the thresholds below.
for (const term of ['smoothstep(.013,.119,lens.w)', 'clamp(footprint * 2.,.0,.2)',
  'riverCells(lensUV,t*1.08,lensBlur)', 'smoothstep(.0,.112+lensBlur,lens.y)', 'smoothstep(.025,.105+lensBlur,lens.y)']) {
  assert(current.includes(term), term)
}

const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage()
  const result = await page.evaluate(({ previous, candidate, optics }) => {
    const canvas = document.createElement('canvas')
    const size = canvas.width = canvas.height = 512
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: false })
    if (!gl) throw Error('WebGL2 required')
    let program = gl.createProgram()
    function attach(type, code) {
      const shader = gl.createShader(type)
      gl.shaderSource(shader, '#version 300 es\n' + code)
      gl.compileShader(shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
      gl.attachShader(program, shader)
    }
    const triangle = `
      void main() {
        gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.);
      }`
    attach(gl.VERTEX_SHADER, triangle)
    attach(gl.FRAGMENT_SHADER, `
      precision highp float;
      uniform vec4 sampleGrid;
      out vec4 result;
      int visits = 0, motions = 0;
      ${previous}
      ${candidate}
      void main() {
        vec2 p = (floor(gl_FragCoord.xy) - 256.) * sampleGrid.x + sampleGrid.y;
        vec4 a = exhaustive(p, sampleGrid.z), b = riverCells(p, sampleGrid.z, sampleGrid.w);
        // Both lobes and the foam are zero at .112 + actual blur.
        // The third distance only enters the junction component.
        float support = .112 + sampleGrid.w;
        result = vec4(float(a.x != b.x || a.z != b.z),
                      float(min(a.y, support) != min(b.y, support)),
                      float(min(a.w, .119) != min(b.w, .119)),
                      float(visits+16*motions)/255.);
      }`)
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
    gl.useProgram(program)
    gl.disable(gl.DITHER)
    const grid = gl.getUniformLocation(program, 'sampleGrid')
    const pixels = new Uint8Array(size * size * 4)
    const errors = [0, 0, 0], histogram = Array(10).fill(0)
    let samples = 0, sites = 0, animated = 0
    const blurs = [0, .05, .10, .15, .2]
    for (const step of [1 / 64, .125, .733]) for (const [i,time] of [0, 1.57, 3.14159, 4.7, 45.1].entries()) {
      gl.uniform4f(grid, step, step === .125 ? .5 : 0, time, blurs[i])
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
      if (gl.getError() !== gl.NO_ERROR || gl.isContextLost()) throw Error('Readback failed')
      for (let i = 0; i < pixels.length; i += 4) {
        for (let j = 0; j < 3; j++) errors[j] += Number(pixels[i + j] !== 0)
        // Both counters are at most nine. Keep the original seed histogram.
        const count = pixels[i + 3] & 15, motion = pixels[i + 3] >> 4
        animated += motion
        if (motion < 1 || motion > count || count > 9) throw Error('Invalid site count')
        histogram[count]++
        sites += count
        samples++
      }
    }
    // Isolate source colour from glare by changing only green at constant
    // peak radiance. Noise and shore distance are controlled test inputs.
    const [spill,bed,water,fall] = optics
    program = gl.createProgram()
    attach(gl.VERTEX_SHADER, triangle)
    attach(gl.FRAGMENT_SHADER, `
      precision highp float;
      #define COAST_FIELD
      out vec4 result;
      float meadowNoise(vec2 p) { return .5; }
      float coastDistance(vec2 p) { return 7.; }
      float foamRaft(vec2 p,float t,float w) { return 0.; }
      float coastFroth(vec2 p,float t,float w) { return 0.; }
      float swashLine(vec2 p,float t) { return 0.; }
      float swashFork(vec2 p,float t) { return 0.; }
      ${spill}
      ${bed}
      void main() {
        int mode = int(gl_FragCoord.y);
        vec4 uWaterFlags = vec4(1.,1.,1.,0.);
        float uStreamTime = 0., vLip = 0., seaSpray = 0., rippleSlope = 0.;
        vec3 cameraPosition = vec3(0.,10.,0.), vGridW = vec3(0.);
        // These optics samples have no flow or lip. The vertex shader
        // multiplies its notch flag by vLip; K exercises the nonzero case.
        float vLipNotch = vLip * 0.;
        vec2 vFlow = vec2(0.), uGridOff = vec2(84.5,70.);
        vec4 vWaterField = mode == 2 ? vec4(1.,.6,0.,1.) : vec4(0.,0.,float(mode),1.);
        vec4 vPulse = vec4(.5,.2,0.,0.);
        const float samples[6] = float[6](0.,.05,.2,.45,.7,1.);
        int col = int(gl_FragCoord.x);
        float waterOpacity = col < 2 ? (mode == 0 ? .45 : (mode == 1 ? .8 : .7)) : samples[col-2];
        vec4 diffuseColor = vec4(.3,gl_FragCoord.x < 1. ? .12 : .85,.95,waterOpacity);
        vec3 outgoingLight = diffuseColor.rgb;
        if (mode == 2) { ${fall} } else { ${water} }
        result = vec4(outgoingLight,diffuseColor.a);
      }`)
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
    gl.useProgram(program)
    gl.viewport(0,0,8,6)
    gl.drawArrays(gl.TRIANGLES,0,3)
    const probes = new Uint8Array(8*3*4)
    gl.readPixels(0,0,8,3,gl.RGBA,gl.UNSIGNED_BYTE,probes)
    if (gl.getError() !== gl.NO_ERROR || gl.isContextLost()) throw Error('Water probe failed')
    const source = ['pool','sea','fall'].map((kind,i) => {
      const row = probes.subarray(i*32)
      return { kind, green: [row[1],row[5]], alpha: [row[3],row[7],row[11]],
        opacitySweep: Array.from({length: 6}, (_,j) => row[11+j*4]) }
    })
    return { samples, errors, histogram, meanSites: sites / samples, animated, blurs, source }
  }, { previous, candidate, optics })
  console.log(JSON.stringify(result))
  assert.deepEqual(result.errors, [0, 0, 0])
  assert(result.meanSites < 9)
  for (const { kind, green, alpha, opacitySweep } of result.source) {
    assert(green[1] > green[0] + 5, kind + ' lost its source colour')
    assert(alpha[0] > 0 && alpha[0] === alpha[1] && alpha[2] === 0, kind + ' lost its alpha')
    const [zero, thin, light, pool, dense, full] = opacitySweep
    assert(zero === 0 && full === 255 && thin > 0 && thin < 128, kind + ' lost thin coverage')
    assert(thin < light && light < pool && pool < dense && dense <= full, kind + ' flattened its opacity curve')
    // In the middle of the jet at stock alpha, at most four 8-bit levels
    // of a full black-to-white step may be transmitted from the bed.
    if (kind === 'fall') assert(dense >= 251, 'upstream bed visible through jet')
  }
} finally {
  await browser.close()
}
