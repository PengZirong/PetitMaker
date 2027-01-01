// Run after stage-round105.py with the same two directory arguments.
import {stageReference} from './stage-reference.mjs'
await stageReference(process.argv[2],process.argv[3],105)
