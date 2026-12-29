import {useEffect,useState} from 'react'
import {stamp,usd,pct,type Run} from '@/lib/model'
import {Stats,Table} from './UI'
import tape from '../../terminal/static/depth.json'

type Level=[number,number,number]
type Frame=[number,boolean,boolean,number,number,Level[],Level[],Level[]]
const frames=tape as Frame[]
function Book({index}:{index:number}){
 const [id,buy,ioc,price,qty,bids,asks,matches]=frames[index]
 const sum=(rows:Level[])=>rows.reduce((s,x)=>s+x[1],0)
 const bid=sum(bids),ask=sum(asks),max=Math.max(...bids.concat(asks).map(r=>r[1]))
 const filled=matches.reduce((s,x)=>s+x[2],0)
 const trades=frames.slice(0,index+1).flatMap(([t,b,,,,,,fills],k)=>fills.map(([maker,p,q])=>[((k+1)/10).toFixed(1),b?'Buy':'Sell',usd(p),q,maker,t]))
 return <>
  <p>Independent synthetic session · price-time priority · 100 ms per order</p>
  <Stats items={[['Elapsed',((index+1)/10).toFixed(1)+' s'],['Best bid',usd(bids[0][0])],['Best ask',usd(asks[0][0])],['Spread',usd(asks[0][0]-bids[0][0])],['Imbalance',pct((bid-ask)/(bid+ask))]]}/>
  <div className="grid gap-4 xl:grid-cols-2">
   <div className="panel grid grid-cols-2">{[bids,asks].map((levels,i)=><Table key={i} head={[i?'Ask':'Bid','Lots','Orders']} rows={levels.map(([p,q,n])=>[usd(p),<div key={p} style={{background:`linear-gradient(to left,${i?'#c8535a66':'#29bf9866'} ${q*100/max}%,transparent 0)`}}>{q}</div>,n])}/>)}</div>
   <section className="panel"><h3 className="p-4">#{id} · {ioc?'IOC':'GTC'} · {buy?'Buy':'Sell'} {qty} at {usd(price)}</h3><p className="px-4 pb-4">{filled} filled · {qty-filled} {ioc?'expired':'resting'}</p>
   <Table head={['Sec','Side','Price','Lots','Maker','Taker']} rows={trades.reverse().slice(0,12)}/></section>
  </div>
 </>
}
export default function Playback({run,event,book}:{run:Run;event:number;book:boolean}){
 const max=(book?frames:run.events).length-1
 const [index,seek]=useState(book?59:Math.max(0,Math.min(Math.floor(event),max)))
 const [speed,pace]=useState(250),[playing,play]=useState(false)
 useEffect(()=>{
  if(!playing)return
  if(index===max){play(false);return}
  const id=setTimeout(()=>seek(index+1),speed)
  return ()=>clearTimeout(id)
 },[index,max,speed,playing])
 const entry=run.events[index]
 return <>
  <div className="tools"><button onClick={()=>{if(index===max)seek(0);play(!playing)}}>{playing?'Pause':'Play'}</button>
   <button onClick={()=>{play(false);seek(Math.min(max,index+1))}}>Step</button>
   <select aria-label="Speed" value={speed} onChange={e=>pace(+e.target.value)}>{[500,250,100,50].map(ms=><option key={ms} value={ms}>{1000/ms} events/s</option>)}</select>
   <input aria-label="Event" type="range" min={0} max={max} value={index} onChange={e=>{play(false);seek(+e.target.value)}}/>
  </div>
  {book?<Book index={index}/>:<>
   <Stats items={[['Event',index+1],['Time UTC',stamp(entry.event_ns)],['Position',entry.position],['Cash',usd(entry.cash_atoms)],['Reserved',usd(entry.reserved)]]}/>
   <Table head={['UTC','Event','Order','Side','Price','Lots','Balance']} rows={run.events.slice(Math.max(0,index-15),index+1).reverse().map(r=>[stamp(r.event_ns),r.kind,r.order_id,r.side,usd(r.price_ticks),r.quantity_lots,usd(r.cash_atoms)])}/>
  </>}
 </>
}
