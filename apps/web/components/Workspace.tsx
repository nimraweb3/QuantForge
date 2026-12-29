'use client'
import {useEffect,type ReactNode} from 'react'
import Link from 'next/link'
import {useRouter} from 'next/navigation'
import dynamic from 'next/dynamic'
import {motion,MotionConfig} from 'motion/react'
import {LayoutGrid,ChartCandlestick,Columns2,ChartPie,Database,CodeXml,FlaskConical,Percent,History,BookOpen,Plus,Download} from 'lucide-react'
import {screens,link,nameOf,type Screen} from '@/lib/model'
import {useBars,usePrefs,useReport,useRuns} from '@/lib/client'
import {Brand} from './Brand'
import {Overview} from './Overview'
const LabChart=dynamic(()=>import('./Backtests'),{ssr:false})
const Builder=dynamic(()=>import('./Builder'),{ssr:false})
const Analysis=dynamic(()=>import('./Analysis'))
const Playback=dynamic(()=>import('./Playback'))
const icons=[LayoutGrid,ChartCandlestick,Columns2,ChartPie,Database,CodeXml,FlaskConical,Percent,History,BookOpen]
type Props={screen:Screen;requested:string;event:number;signOut:ReactNode}
export default function Workspace({screen,requested,event,signOut}:Props){
 const router=useRouter(),runs=useRuns(),bars=useBars()
 const last=usePrefs(s=>s.last),set=usePrefs(s=>s.set)
 const list=runs.data??[]
 const id=list.find(r=>r.run_id===(requested||last))?.run_id||list[0]?.run_id||''
 const result=useReport(id),run=result.data
 useEffect(()=>{if(id)set({last:id})},[id,set])
 const views=Object.entries(screens)
 const failed=runs.error||bars.error||result.error
 return <MotionConfig reducedMotion="user"><div className="desk">
  <aside><Brand/>
   <nav aria-label="Research tools">{views.map(([key,label],i)=>{
    const Icon=icons[i]
    return <div key={key}>{[0,4,8].includes(i)&&<small>{i===0?'Workspace':i===4?'Research':'Simulation'}</small>}
     <Link href={link(key as Screen,id)} aria-current={key===screen?'page':undefined}><Icon size={18}/>{label}</Link></div>
   })}</nav>
   <div className="source">SYN/USD &nbsp; / &nbsp; 1h<br/>Synthetic data · Jan 2024{signOut}</div>
  </aside>
  <div className="min-w-0">
   <header><select aria-label="Selected backtest" value={id} onChange={e=>router.push(link(screen,e.target.value))}>{list.map(r=><option key={r.run_id} value={r.run_id}>{nameOf(r)}</option>)}</select>
    {id&&<a className="btn" href={'/v1/runs/'+id+'/export.zip'} download><Download size={15}/>Export</a>}
    <Link className="primary" href={link('builder',id)}><Plus size={16}/>New backtest</Link>
   </header>
   <motion.main key={screen+id} initial={{opacity:.65}} animate={{opacity:1}} transition={{duration:.18}}>
    <div className="flex justify-between items-center mb-6"><h1>{screen==='overview'?'Research overview':screens[screen]}</h1><span className="muted">SYN/USD · 1h · Synthetic</span></div>
    {failed?<p role="alert">{failed.message} <button onClick={()=>location.reload()}>Retry</button></p>:
     !run||!bars.data?<p>{runs.isSuccess&&!list.length?'Waiting for seeded runs…':'Loading research data…'}</p>:
     screen==='overview'?<Overview run={run} bars={bars.data} list={list}/>:
     screen==='builder'?<Builder run={run}/>:
     screen==='backtests'||screen==='market'?<LabChart run={run} bars={bars.data} market={screen==='market'}/>:
     screen==='book'||screen==='replay'?<Playback run={run} event={event} book={screen==='book'}/>:
     <Analysis run={run} bars={bars.data} list={list} screen={screen}/>}
   </motion.main>
  </div>
 </div></MotionConfig>
}
