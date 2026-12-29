// One folded plate per four-hour interval, ordered clockwise around the axis.
// Relative intraday movement displaces the rim of each plate.
export function sculpture(canvas,bars){
 const ctx=canvas.getContext('2d')
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const tau=Math.PI*2
 const plates=Array.from({length:Math.floor(bars.length/4)},(_,i)=>
  Math.abs(Math.log(+bars[4*i+3].close_ticks/+bars[4*i].open_ticks)))
 const peak=Math.max(...plates,1e-9)
 const profile=plates.map((v,i)=>[1,2,3,4,3,2,1].reduce((a,w,j)=>
  a+w*plates[(i+j-3+plates.length)%plates.length],0)/(16*peak))
 let frame=0,phase=0,tilt=0,target=0,alive=true,active=true,visible=true,last=0
 let camera
 if(window.qfThree)window.qfThree().then(T=>{
  if(!alive)return
  camera={v:new T.Vector3(),matrix:new T.Matrix4()}
  draw()
 }).catch(()=>{})
 function draw(){
  const size=canvas.width
  ctx.setTransform(size/640,0,0,size/640,size/2,size/2)
  ctx.clearRect(-320,-320,640,640)
  const pitch=.68+tilt,roll=-.48
  const cp=Math.cos(pitch),sp=Math.sin(pitch),cr=Math.cos(roll),sr=Math.sin(roll)
  if(camera)camera.matrix.set(cr,-sr*cp,sr*sp,0,sr,cr*cp,-cr*sp,0,0,sp,cp,0,0,0,0,1)
  function project(x,y,z){
   if(camera){
    const p=camera.v.set(x,y,z).applyMatrix4(camera.matrix)
    return [p.x,p.y,p.z]
   }
   const v=y*cp-z*sp
   return [cr*x-sr*v,sr*x+cr*v,y*sp+z*cp]
  }
  const slices=profile.map((level,i)=>{
   const a=tau*i/profile.length+phase
   const h=50*Math.sin(2*a-1.2+phase)+19*Math.cos(3*a+phase)
   const twist=a*1.5+.25+phase*.5
   const point=(r,z)=>{
    const u=r*Math.cos(twist)-z*Math.sin(twist)
    const v=r*Math.sin(twist)+z*Math.cos(twist)
    const d=178+u
    return project(d*Math.cos(a)-v*.36*Math.sin(a),d*Math.sin(a)+v*.36*Math.cos(a),h+v)
   }
   const w=86+level*30
   return {corners:[point(-w,-50),point(w,-50),point(w,50),point(-w,50)],z:point(0,0)[2],a,twist}
  }).sort((a,b)=>a.z-b.z)
  ctx.lineJoin='round'
  for(const {corners:p,a,twist} of slices){
   const light=.5+.5*Math.cos(3*a+phase-.7)
   const g=ctx.createLinearGradient(...p[0].slice(0,2),...p[2].slice(0,2))
   g.addColorStop(0,'rgba(120,203,255,.58)')
   g.addColorStop(.17,'rgba(26,110,244,.68)')
   g.addColorStop(.46,'rgba(5,48,154,.86)')
   g.addColorStop(.78,'rgba(1,23,81,.9)')
   g.addColorStop(1,'rgba(43,144,255,.65)')
   ctx.beginPath()
   for(const [x,y] of p)ctx.lineTo(x,y)
   ctx.closePath();ctx.fillStyle=g;ctx.fill()
   for(let j=0;j<4;j++){
    const [x,y]=p[j],[u,v]=p[(j+1)%4]
    const shine=Math.pow(.5+.5*Math.sin(twist+j*Math.PI/2+a*2),4)
    const edge=ctx.createLinearGradient(x,y,u,v)
    edge.addColorStop(0,'rgba(226,250,255,.96)')
    edge.addColorStop(.14,'rgba(124,204,255,'+(.42+.55*shine)+')')
    edge.addColorStop(.69,'rgba(100,185,255,'+(.16+.79*shine)+')')
    edge.addColorStop(1,'rgba(185,231,255,.85)')
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v)
    ctx.strokeStyle=edge;ctx.lineWidth=.72+light*.55;ctx.stroke()
   }
  }
 }
 function tick(t){
  frame=0
  if(!visible||!alive)return
  const auto=active&&!reduced.matches
  if(auto)phase+=Math.min(65,t-last)*.000095
  last=t
  tilt+=(target-tilt)*.14
  draw()
  if(auto||Math.abs(target-tilt)>.001)request()
 }
 function request(){if(!frame&&visible&&alive)frame=requestAnimationFrame(tick)}
 const resize=new ResizeObserver(()=>{
  canvas.width=canvas.height=Math.min(1550,Math.ceil(canvas.clientWidth*Math.max(devicePixelRatio,1.5)))
  draw()
 })
 const inView=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;request()})
 resize.observe(canvas);inView.observe(canvas)
 canvas.onpointermove=e=>{if(!reduced.matches){target=(e.offsetY/canvas.clientHeight-.5)*.5;request()}}
 canvas.onpointerleave=()=>{target=0;request()}
 reduced.addEventListener('change',request)
 return {pause(value){active=!value;request()},stop(){
  alive=false;cancelAnimationFrame(frame);resize.disconnect();inView.disconnect()
  reduced.removeEventListener('change',request)
 }}
}
