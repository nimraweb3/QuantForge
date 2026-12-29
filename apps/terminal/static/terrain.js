// Population standard deviation of trailing hourly log returns, in percent.
export function volatility(bars){
 const r=bars.slice(1).map((bar,i)=>100*Math.log(bar.close_ticks/bars[i].close_ticks))
 const sum=[0],squares=[0]
 r.forEach((v,i)=>{sum.push(sum[i]+v);squares.push(squares[i]+v*v)})
 return (end,n)=>{
  if(n<2||end<n||end>r.length)throw RangeError('Outside the recorded window')
  const mean=(sum[end]-sum[end-n])/n
  return Math.sqrt(Math.max(0,(squares[end]-squares[end-n])/n-mean*mean))
 }
}
