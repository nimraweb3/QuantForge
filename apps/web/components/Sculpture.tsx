'use client'
import {useEffect,useRef,useState} from 'react'
import {Pause,Play} from 'lucide-react'
import gsap from 'gsap'
import {sculpture} from '../../terminal/static/sculpture.js'
import {useBars} from '@/lib/client'

export function Sculpture(){
 const ref=useRef<HTMLCanvasElement>(null),[paused,pause]=useState(false)
 const scene=useRef<ReturnType<typeof sculpture>|null>(null)
 const {data}=useBars()
 useEffect(()=>{
  if(!data||!ref.current)return
  const canvas=ref.current
  const view=sculpture(canvas,data)
  scene.current=view
  const motion=gsap.matchMedia()
  motion.add('(prefers-reduced-motion: no-preference)',()=>{
   gsap.from(canvas,{opacity:0,scale:.93,duration:.65,ease:'power2.out'})
  })
  return ()=>{view.stop();scene.current=null;motion.revert()}
 },[data])
 useEffect(()=>{scene.current?.pause(paused)},[paused,data])
 return <figure>
  <canvas id="glass" width="640" height="640" ref={ref} role="img" aria-label="Glass ring generated from four-hour SYN/USD price changes"/>
  <figcaption>Fig. 01 &nbsp; / &nbsp; SYN/USD · 4h price changes
   <button id="still" aria-label={paused?'Play sculpture':'Pause sculpture'} onClick={()=>pause(!paused)}>{paused?<Play/>:<Pause/>}</button>
  </figcaption>
 </figure>
}
