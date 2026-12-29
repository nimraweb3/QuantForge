import {redirect} from 'next/navigation'
import Link from 'next/link'
import {ArrowDown,ArrowRight,ArrowUpRight} from 'lucide-react'
import {allowed} from '@/lib/auth'
import {Brand} from '@/components/Brand'
import {Sculpture} from '@/components/Sculpture'
import {Menu} from '@/components/Menu'
import {Study} from '@/components/Study'
import './landing.css'

export const dynamic='force-dynamic'
const repo='https://github.com/nimraweb3/QuantForge'
const questions=[
 ['What data does the lab use?','The SYN/USD sample contains 744 synthetic hourly candles from January 2024. Results apply only to this simulation.','market','Inspect the data'],
 ['How are trades simulated?','Rust processes bars in time order. Orders wait for an eligible open after signal latency. Available volume can split one order into several fills.','replay','Replay the journal'],
 ['How can I reproduce a result?','Export the strategy, data, ledger and checksums from the lab. Run python python/verify.py with the archive path to compare a fresh simulation against its contents.','builder','Configure a strategy']
]
export default async function Landing(){
 if(!await allowed())redirect('/login')
 return <div className="front">
  <header className="mast wrap"><Brand/><Menu/>
   <a className="repository" href={repo}>GitHub <ArrowUpRight/></a>
   <Link className="launch" href="/lab/overview">Open lab <ArrowRight/></Link>
  </header>
  <main>
   <div className="intro wrap"><section>
    <h1>Quantitative<br/>research <em>lab.</em></h1>
    <p>Test a strategy on 744 hours of synthetic market data. Replay every fill and see how fees change the result.</p>
    <div className="calls"><Link id="enterLab" className="launch" href="/lab/overview">Open the lab <ArrowRight/></Link><a className="explore" href="#study">Explore a backtest <ArrowDown/></a></div>
   </section><Sculpture/></div>
   <section className="night" id="study"><div className="wrap"><Study/></div></section>
   <section className="methodology wrap" id="method"><h2>Methodology</h2>
    <div>{questions.map(([title,desc,path,label])=><details key={title}><summary>{title}</summary><p>{desc}</p><Link href={'/lab/'+path}>{label} <ArrowRight/></Link></details>)}</div>
   </section>
  </main>
  <footer className="wrap"><Brand/><span>Research workspace &nbsp; / &nbsp; Synthetic data</span><a href={repo}>GitHub <ArrowUpRight/></a></footer>
 </div>
}
