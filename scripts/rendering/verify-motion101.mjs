import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'

// Compare an R100 water audit with the isolated motion trial, both captured
// by the same instrumented probe. These are logical evaluations, not clocks.
function audit(root, round) {
  const data = JSON.parse(readFileSync(join(root, 'meter' + round + '.json'), 'utf8'))
  const {samples, histogram, animated, blurs, errors, meanSites} = data
  assert.equal(samples, 3932160)
  assert.deepEqual(blurs, [0, .05, .1, .15, .2])
  assert.deepEqual(errors, [0, 0, 0])
  assert(Array.isArray(histogram) && histogram.length === 10 && histogram[0] === 0)
  assert(histogram.every(n => Number.isSafeInteger(n) && n >= 0))
  assert.equal(histogram.reduce((sum, n) => sum + n), samples)
  const seeds = histogram.reduce((sum, n, i) => sum + i*n, 0)
  assert.equal(seeds/samples, meanSites)
  assert(Number.isSafeInteger(animated) && animated >= samples && animated <= seeds)
  if (round === 100) assert.equal(animated, seeds)
  return data
}
export function verifyMotion(root) {
  const before = audit(root, 100), after = audit(root, 101)
  assert.deepEqual({...after, animated: before.animated}, before)
  assert(after.animated < before.animated)
  return {samples: before.samples, before: before.animated, after: after.animated,
    ratio: after.animated/before.animated}
}
