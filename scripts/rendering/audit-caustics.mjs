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
assert(candidate.includes('visits++'))
// If a larger support is introduced, review the pruning rule and the thresholds below.
for (const term of ['smoothstep(.013,.119,lens.w)', 'clamp(footprint * 2.,.0,.2)',
  'smoothstep(.0,.112+lensBlur,lens.y)', 'smoothstep(.025,.105+lensBlur,lens.y)']) {
  assert(current.includes(term), term)
}

const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage()
  const result = await page.evaluate(({ previous, candidate }) => {
    const canvas = document.createElement('canvas')
    const size = canvas.width = canvas.height = 512
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: false })
    if (!gl) throw Error('WebGL2 required')
    const program = gl.createProgram()
    function attach(type, code) {
      const shader = gl.createShader(type)
      gl.shaderSource(shader, '#version 300 es\n' + code)
      gl.compileShader(shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
      gl.attachShader(program, shader)
    }
    attach(gl.VERTEX_SHADER, `
      void main() {
        gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.);
      }`)
    attach(gl.FRAGMENT_SHADER, `
      precision highp float;
      uniform vec3 sampleGrid;
      out vec4 result;
      int visits = 0;
      ${previous}
      ${candidate}
      void main() {
        vec2 p = (floor(gl_FragCoord.xy) - 256.) * sampleGrid.x + sampleGrid.y;
        vec4 a = exhaustive(p, sampleGrid.z), b = riverCells(p, sampleGrid.z);
        // Both lobes and the foam are zero at .112 + max blur.
        // The third distance only enters the junction component.
        result = vec4(float(a.x != b.x || a.z != b.z),
                      float(min(a.y, .312) != min(b.y, .312)),
                      float(min(a.w, .119) != min(b.w, .119)),
                      float(visits)/255.);
      }`)
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
    gl.useProgram(program)
    gl.disable(gl.DITHER)
    const grid = gl.getUniformLocation(program, 'sampleGrid')
    const pixels = new Uint8Array(size * size * 4)
    const errors = [0, 0, 0], histogram = Array(10).fill(0)
    let samples = 0, sites = 0
    for (const step of [1 / 64, .125, .733]) for (const time of [0, 1.57, 3.14159, 4.7, 45.1]) {
      gl.uniform3f(grid, step, step === .125 ? .5 : 0, time)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
      if (gl.getError() !== gl.NO_ERROR || gl.isContextLost()) throw Error('Readback failed')
      for (let i = 0; i < pixels.length; i += 4) {
        for (let j = 0; j < 3; j++) errors[j] += Number(pixels[i + j] !== 0)
        const count = pixels[i + 3]
        if (count < 1 || count > 9) throw Error('Invalid site count')
        histogram[count]++
        sites += count
        samples++
      }
    }
    return { samples, errors, histogram, meanSites: sites / samples }
  }, { previous, candidate })
  console.log(JSON.stringify(result))
  assert.deepEqual(result.errors, [0, 0, 0])
  assert(result.meanSites < 9)
} finally {
  await browser.close()
}
