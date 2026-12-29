import assert from 'node:assert/strict'
import {volatility} from '../apps/terminal/static/terrain.js'
const sample=volatility([1,2,1,1,1,200].map(close_ticks=>({close_ticks})))
assert.ok(Math.abs(sample(2,2)-100*Math.log(2))<1e-10)
assert.ok(sample(4,2)<1e-7)
assert.throws(()=>sample(1,2))
assert.throws(()=>sample(6,2))
