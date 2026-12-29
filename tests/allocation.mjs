import assert from 'node:assert/strict'
import allocate from '../apps/terminal/static/allocation.js'
const a=[100,110,99,10000,8000,8500,9000],b=[100,100,100,100,100,100,100]
const [fit,half,first]=allocate(a,b,3)
assert.equal(fit.weight,0)
assert.equal(fit.net,0)
assert.ok(Math.abs(first.dd+.2)<1e-12)
assert.ok(Math.abs(half.cvar-.1)<1e-12)
assert.equal(allocate(a,a,3)[0].weight,.5)
assert.equal(allocate(b,a,3)[0].weight,1)
assert.equal(allocate(a.map((v,i)=>i>=3?v*2:v),b,3)[0].weight,fit.weight)
assert.throws(()=>allocate(a,b.slice(1),3))
console.log('Training boundary, weighting, tail loss and drawdown passed.')
