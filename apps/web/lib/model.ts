export type Spec = {
  strategy:'sma'|'hold'; fast:number; slow:number; fee:number; slip:number
  cash:number; cap:number; lots:number; latency:number; tif:'gtc'|'ioc'
}
export type Bar = {
  open_ns:string; available_ns:string; open_ticks:string; close_ticks:string
  high_ticks:string; low_ticks:string; volume_lots:string
}
export type Entry = {
  event_ns:string; kind:string; order_id:string; side:string; price_ticks:string
  quantity_lots:string; fee_atoms:string; cash_atoms:string; position:string
  reserved:string; nav_atoms:string; fees:string; realized:string
}
export type Summary = {
  run_id:string; canonical:string; spec:Spec; dataset:{sha256:string}
  metrics:{net:number; drawdown:number; sharpe:number|null; fills:number; fees:string
    volatility:number|null; turnover:number; var95:number; cvar95:number}
}
export type Run = Summary & { state:'succeeded'; events:Entry[] }
export type Job = {run_id:string; state:'running'|'queued'|'failed'|'cancelled'|'succeeded'}
export const usd=(v:number|string)=> (+v/100).toLocaleString('en-US',{style:'currency',currency:'USD'})
export const pct=(v:number)=> (v>0?'+':'')+(v*100).toFixed(2)+'%'
export const stamp=(ns:string)=>new Date(+ns/1e6).toISOString().slice(5,16).replace('T',' ')
export const strategy=(s:Spec)=>s.strategy==='hold'?'Buy & hold':`SMA ${s.fast} / ${s.slow}`
export const nameOf=(r:Summary)=>`${strategy(r.spec)} · ${r.spec.fee/100} bp · #${r.run_id.slice(-6)}`
export const marksOf=(r:Run)=>r.events.filter(e=>e.kind==='mark')
export const returns=(nav:number[],cash:number)=>nav.map((v,i)=>v/(i?nav[i-1]:cash)-1)
export const screens={
 overview:'Overview',backtests:'Backtests',compare:'Compare',portfolio:'Portfolio',
 market:'Market data',builder:'Builder',factors:'Factor lab',fees:'Fee study',
 replay:'Replay',book:'Order book'
}
export type Screen=keyof typeof screens
export const link=(screen:Screen,id:string,event?:number)=>`/lab/${screen}?run=${id}${event===undefined?'':'&event='+event}`
