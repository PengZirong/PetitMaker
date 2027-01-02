// Keep the latest verified round shared by evidence producers and consumers.
// Their lower bounds differ as newer checks were introduced over time.
export const latestReview = 115

export function trailRoundOption(option) {
  const n = Number(option.slice('--round='.length))
  if (!Number.isInteger(n) || n < 95 || n > latestReview || option !== '--round=' + n)
    throw Error('Expected --round=95 through --round=' + latestReview)
  return n
}
