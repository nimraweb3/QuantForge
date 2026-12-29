'use client'
import {useState} from 'react'
import Link from 'next/link'
import {Menu as Bars,X} from 'lucide-react'
export function Menu(){
 const [open,toggle]=useState(false)
 return <>
  <div className={'links'+(open?' opened':'')} onClick={()=>toggle(false)}>
   <Link href="/lab/backtests">Backtests</Link><Link href="/lab/portfolio">Portfolio</Link>
   <Link href="/lab/factors">Factor lab</Link><a href="#method">Methodology</a>
  </div>
  <button id="menu" aria-label="Menu" aria-expanded={open} onClick={()=>toggle(!open)}>{open?<X/>:<Bars/>}</button>
 </>
}
