'use client'
import Link from 'next/link'
import {useState} from 'react'
import {ArrowRight} from 'lucide-react'
import {useReport,useRuns} from '@/lib/client'
import {link,marksOf,nameOf,pct,returns,stamp,strategy,usd,type Run} from '@/lib/model'

export function Heatmap({run}:{run:Run}){
 const marks=marksOf(run),values=returns(marks.map(m=>+m.nav_atoms),run.spec.cash)
 const peak=Math.max(1e-9,...values.map(Math.abs))
 const [index,select]=useState(()=>Math.max(0,values.findIndex(v=>Math.abs(v)===peak)))
 const mark=marks[index],url=link('replay',run.run_id,run.events.indexOf(mark))
 return <div className="heatmap">
  <div className="mapTitle"><h3>Hourly returns</h3><span>Loss <i/> Gain</span></div>
  <div className="heatLayout"><div className="yAxis">{['00h','06h','12h','18h'].map(t=><span key={t}>{t}</span>)}</div>
   <div id="heat" tabIndex={0} role="group" aria-label="Return by day and hour. Use arrow keys to select, Enter to replay." onKeyDown={e=>{
    if(e.key==='Enter')return document.getElementById('jump')?.click()
    const deltas:Record<string,number>={ArrowLeft:-24,ArrowRight:24,ArrowUp:-1,ArrowDown:1}
    if(deltas[e.key]){e.preventDefault();select(Math.max(0,Math.min(values.length-1,index+deltas[e.key])))}
   }}>{values.map((v,i)=><i key={i} onPointerEnter={e=>{if(e.pointerType==='mouse')select(i)}} onPointerDown={()=>select(i)}
    className={i===index?'picked':''} style={{background:v===0?'#1d3150':`color-mix(in srgb,${v<0?'#ff846d':'#44edcb'} ${16+84*Math.sqrt(Math.abs(v)/peak)}%,#122544)`}}/>)}</div>
   <div className="xAxis">{['Jan 1','8','16','24','31'].map(t=><span key={t}>{t}</span>)}</div>
  </div>
  <div className="mapRead"><output>Close {stamp(mark.event_ns)} UTC · {pct(values[index])} · {usd(mark.nav_atoms)}</output><Link id="jump" href={url}>Replay hour <ArrowRight/></Link></div>
 </div>
}

export function Study(){
 const runs=useRuns(),[selected,choose]=useState('')
 const id=selected||runs.data?.[0]?.run_id||''
 const {data:run,error}=useReport(id)
 if(error||runs.error)return <p role="alert">Could not load the research service. <button onClick={()=>location.reload()}>Retry</button></p>
 if(!run||!runs.data)return <p>{runs.data?.length===0?'Waiting for the first simulation to finish…':'Loading backtests…'}</p>
 const {spec,metrics}=run
 return <>
  <div className="studyIntro"><div><small>SYNTHETIC &nbsp; / &nbsp; JAN 2024</small><h2>Inside a backtest</h2></div>
   <select aria-label="Backtest to explore" value={id} onChange={e=>choose(e.target.value)}>{runs.data.map(r=><option key={r.run_id} value={r.run_id}>{nameOf(r)}</option>)}</select>
  </div>
  <div className="studyBody"><div><h3>{strategy(spec)}</h3>
   <p>{spec.strategy==='hold'?'Buy once and hold through the final bar.':`Enter when the ${spec.fast}-hour average rises above the ${spec.slow}-hour average. Exit when it falls below.`} The simulation charges {spec.fee/100} basis points per fill.</p>
   <dl>{[['Net return',pct(metrics.net)],['Max drawdown',pct(metrics.drawdown)],['Fills',metrics.fills]].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
   <Link href={link('backtests',id)}>Inspect trades <ArrowRight/></Link></div>
   <Heatmap key={id} run={run}/>
  </div>
 </>
}
