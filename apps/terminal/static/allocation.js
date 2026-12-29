// Two normalized strategy sleeves. Capital drifts during the holdout.
function allocation(a,b,cut){
 if(a.length!==b.length||cut<3||cut+3>=a.length||!Number.isInteger(cut)||
    !a.concat(b).every(n=>Number.isFinite(n)&&n>0))throw Error('Invalid allocation window')
 const mean=x=>x.reduce((sum,v)=>sum+v,0)/x.length
 const returns=x=>x.slice(1).map((v,i)=>v/x[i]-1)
 const x=returns(a.slice(0,cut)),y=returns(b.slice(0,cut))
 const d=x.map((v,i)=>v-y[i]),mu=mean(d),base=mean(y)
 const variance=mean(d.map(v=>(v-mu)**2))
 const weight=variance<1e-20 ? .5:Math.min(1,Math.max(0,-mean(d.map((v,i)=>(v-mu)*(y[i]-base)))/variance))
 // One hourly return excluded between training and evaluation.
 function evaluate(w){
  const nav=a.slice(cut).map((v,i)=>w*v/a[cut]+(1-w)*b[cut+i]/b[cut])
  let peak=1,dd=0
  for(const v of nav){peak=Math.max(peak,v);dd=Math.min(dd,v/peak-1)}
  const r=returns(nav),loss=r.map(v=>-v).sort((a,b)=>a-b)
  const var95=loss[Math.ceil(.95*r.length)-1]
  return {weight:w,curve:nav.map(v=>v-1),net:nav.at(-1)-1,dd,var95,cvar:mean(loss.filter(v=>v>=var95))}
 }
 return [weight,.5,1,0].map(evaluate)
}
export default allocation
