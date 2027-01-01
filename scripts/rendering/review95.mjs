import {renderReview,trailArgs} from './render-review.mjs'
const {round,paths}=trailArgs(process.argv.slice(2))
await renderReview(round,paths)
