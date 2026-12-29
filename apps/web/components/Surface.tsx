import {useEffect,useMemo,useRef,useState} from 'react'
import {Canvas,useFrame} from '@react-three/fiber'
import {BufferGeometry,Float32BufferAttribute,Color,type Group} from 'three'
import {Maximize2,Pause,Play,X} from 'lucide-react'
import {volatility,mountain} from '../../terminal/static/terrain.js'
import {stamp,type Bar} from '@/lib/model'

function Mesh({bars,hour,lookback}:{bars:Bar[];hour:number;lookback:number}){
 const ref=useRef<Group>(null)
 const {geometry,height}=useMemo(()=>{
  const sigma=volatility(bars)
  const height=(n:number,h:number)=>sigma(h,n)*2.3-.95
  const coords:number[]=[],colors:number[]=[]
  const point=(n:number,h:number)=>{
   const y=height(n,h)
   const tint=new Color('#2068ff').lerp(new Color('#9bffda'),Math.min(1,Math.max(0,y+.25)))
   coords.push((h-407)/112,y,(42-n)/22)
   colors.push(...tint.toArray())
  }
  for(let n=12;n<=72;n+=2)for(let h=72;h<740;h+=4){point(n,h);point(n,h+4)}
  for(let h=72;h<744;h+=20)for(let n=12;n<72;n+=2){point(n,h);point(n+2,h)}
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new Float32BufferAttribute(coords,3))
  geometry.setAttribute('color',new Float32BufferAttribute(colors,3))
  return {geometry,height}
 },[bars])
 useEffect(()=>()=>geometry.dispose(),[geometry])
 useFrame(({pointer})=>{
  if(ref.current&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
   ref.current.rotation.y+=(-.28+pointer.x*.3-ref.current.rotation.y)*.12
 })
 return <group ref={ref} rotation={[.45,-.28,0]}>
  <lineSegments geometry={geometry}><lineBasicMaterial vertexColors/></lineSegments>
  <mesh position={[(hour-407)/112,height(lookback,hour),(42-lookback)/22]}>
   <sphereGeometry args={[.066,16,16]}/><meshBasicMaterial color="#ffe299"/>
  </mesh>
 </group>
}
function Fallback({bars,n,playing}:{bars:Bar[];n:number;playing:boolean}){
 const ref=useRef<HTMLCanvasElement>(null)
 const [sample,setSample]=useState('')
 useEffect(()=>{
  const scene=mountain(ref.current!,bars,(t:string,_:number,v:number)=>setSample(stamp(t)+' UTC · '+v.toFixed(3)+'%'))
  scene.lookback(n)
  if(playing)scene.toggle()
  return scene.stop
 },[bars,n,playing])
 return <><canvas ref={ref} tabIndex={0} aria-label="Volatility by hour, use arrow keys to select"/><output>{sample}</output></>
}
export default function Surface({bars}:{bars:Bar[]}){
 const [n,pick]=useState(24),[hour,move]=useState(432),[playing,play]=useState(false)
 const [webgl]=useState(()=>!!document.createElement('canvas').getContext('webgl2'))
 const dialog=useRef<HTMLDialogElement>(null),[big,expand]=useState(false)
 const sigma=useMemo(()=>volatility(bars),[bars])
 useEffect(()=>{
  if(!playing||!webgl)return
  const id=setInterval(()=>move(h=>h>=743?72:h+1),90)
  return ()=>clearInterval(id)
 },[playing,webgl])
 const content=<div className="surface">
  <div className="tools"><h3>Volatility surface</h3>
   <select aria-label="Lookback hours" value={n} onChange={e=>pick(+e.target.value)}>{[12,24,36,48,60,72].map(i=><option value={i} key={i}>{i}h</option>)}</select>
   <button aria-label={playing?'Pause surface':'Play surface'} onClick={()=>play(!playing)}>{playing?<Pause size={15}/>:<Play size={15}/>}</button>
   <button aria-label={big?'Close surface':'Expand surface'} onClick={()=>{if(big)dialog.current?.close();else{expand(true);dialog.current?.showModal()}}}>{big?<X size={15}/>:<Maximize2 size={15}/>}</button>
  </div>
  {webgl?<><div className="mesh"><Canvas camera={{position:[0,0,6],fov:38}} dpr={[1,1.6]}><Mesh bars={bars} lookback={n} hour={hour}/></Canvas></div>
   <div className="flex gap-3 items-center"><input aria-label="Surface hour" type="range" min={72} max={743} value={hour} onChange={e=>move(+e.target.value)}/><output>{stamp(bars[hour].available_ns)} UTC · {sigma(hour,n).toFixed(3)}%</output></div></>:
    <Fallback bars={bars} n={n} playing={playing}/>}
  {big&&<p>Height shows the standard deviation of hourly log returns. The selected value uses only the preceding window. The canvas fallback smooths the display.</p>}
 </div>
 return <div className="min-w-0">{!big&&content}<dialog ref={dialog} onClose={()=>expand(false)} aria-label="Volatility surface">{big&&content}</dialog></div>
}
