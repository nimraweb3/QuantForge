import Link from 'next/link'
import {useQueries} from '@tanstack/react-query'
import dynamic from 'next/dynamic'
import {ArrowRight,ArrowUpRight} from 'lucide-react'
import {marksOf,pct,usd,link,strategy,type Bar,type Run,type Summary} from '@/lib/model'
import {runQuery} from '@/lib/client'
import {Stats,Table,Trend} from './UI'
const Surface=dynamic(()=>import('./Surface'),{ssr:false})
export function Overview({run,bars,list}:{run:Run;bars:Bar[];list:Summary[]}){
 const m=run.metrics,end=+marksOf(run).at(-1)!.nav_atoms
 const recent=[run,...list.filter(r=>r.run_id!==run.run_id)].slice(0,6)
 const reports=useQueries({queries:recent.map(r=>runQuery(r.run_id))})
 return <>
  <section className="panel">
   <div className="vista"><div className="summary">
    <small>SELECTED BACKTEST</small>
    <h2>{strategy(run.spec)}</h2><p>{run.spec.lots} lots · {run.spec.fee/100} bp fee</p>
    <strong>{usd(end)}</strong>
    <p><b className={end>=run.spec.cash?'up':'down'}>{pct(m.net)}</b> &nbsp; {usd(end-run.spec.cash)} P&amp;L</p>
    <Link href={link('backtests',run.run_id)} className="btn">View backtest <ArrowRight size={16}/></Link>
   </div><Surface bars={bars}/></div>
   <Stats items={[['Sharpe ratio',m.sharpe?.toFixed(2)??'—'],['Max drawdown',pct(m.drawdown)],['Annualized volatility',m.volatility==null?'—':pct(m.volatility)],['Fills',m.fills],['Fees paid',usd(m.fees)]]}/>
  </section>
  <div className="flex justify-between items-center mt-8 mb-4"><h2>Backtests</h2><Link href={link('compare',run.run_id)}>Compare runs ↗</Link></div>
  <div className="panel"><Table head={['Strategy','Equity curve','Return','Sharpe','Drawdown','Fills','Inspect']} rows={recent.map((r,i)=>{
   const report=reports[i].data
   return [<Link href={link('overview',r.run_id)} key={r.run_id}>{strategy(r.spec)} · {r.spec.fee/100} bp</Link>,
    report?<Trend key={i} data={marksOf(report).map(v=>+v.nav_atoms)} color={['#79b8ff','#69d8c0','#f6bf81'][i%3]}/>:null,
    <span key="net" className={r.metrics.net>=0?'up':'down'}>{pct(r.metrics.net)}</span>,r.metrics.sharpe?.toFixed(2)??'—',pct(r.metrics.drawdown),r.metrics.fills,
    <Link key="inspect" aria-label={'Inspect '+r.run_id} href={link('backtests',r.run_id)}><ArrowUpRight size={18}/></Link>]
  })}/></div>
 </>
}
