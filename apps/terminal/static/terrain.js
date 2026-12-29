// Population standard deviation of trailing hourly log returns, in percent.
export function volatility(bars){
 const r=bars.slice(1).map((bar,i)=>100*Math.log(bar.close_ticks/bars[i].close_ticks))
 const sum=[0],squares=[0]
 r.forEach((v,i)=>{sum.push(sum[i]+v);squares.push(squares[i]+v*v)})
 return (end,n)=>{
  if(n<2||end<n||end>r.length)throw RangeError('Outside the recorded window')
  const mean=(sum[end]-sum[end-n])/n
  return Math.sqrt(Math.max(0,(squares[end]-squares[end-n])/n-mean*mean))
 }
}

// The canvas draws far-to-near ribbons from an orthographic 3D projection.
// The standalone report uses the same projection without a runtime dependency.
export function mountain(canvas,bars,report){
 const ctx=canvas.getContext('2d'), sigma=volatility(bars)
 const motion=matchMedia('(prefers-reduced-motion: reduce)')
 const last=bars.length-1, start=72, nx=163, nz=61
 const endAt=x=>start+Math.round((last-start)*x/(nx-1))
 const grid=Array.from({length:nz},(_,j)=>Array.from({length:nx},(_,i)=>{
  const n=72-j, end=endAt(i)
  let v=0
  for(let k=-17;k<=17;k++)v+=(18-Math.abs(k))*sigma(Math.min(last,Math.max(start,end+k)),n)
  return v/324
 }))
 const values=grid.flat().sort((a,b)=>a-b)
 const low=values[Math.floor(values.length*.02)],high=values.at(-1)
 const height=v=>Math.max(.01,(v-low)/(high-low||1))
 const palette=[[46,36,96],[88,66,182],[151,111,253],[226,153,240],[255,166,133],[255,235,182]]
 function color(v,light=1){
  const t=Math.min(4.999,5*v),idx=Math.floor(t)
  return 'rgb('+palette[idx].map((c,k)=>Math.round(light*(c+(palette[idx+1][k]-c)*(t-idx)))).join(',')+')'
 }
 let W,H,frame=0,disposed=false,view=0,target=0,cursor=110,row=48,play=false,lastTick=0
 const shades=grid.map(line=>line.map(v=>color(Math.pow(height(v),.8),1.12)))
 const born=performance.now()
 let sweep=motion.matches?1:0
 let three
 if(window.qfThree)window.qfThree().then(T=>{
  if(disposed)return
  three={camera:new T.OrthographicCamera(-1,1,1,-1,.01,20),v:new T.Vector3()}
  paint()
 }).catch(()=>{})
 function paint(){
  if(!W||!H)return
  ctx.clearRect(0,0,W,H)
  const angle=-.39+view*.17, tilt=.42, c=Math.cos(angle),s=Math.sin(angle)
  if(three){
   const cam=three.camera
   cam.rotation.set(-tilt,-angle,0,'YXZ')
   cam.position.set(0,0,5).applyQuaternion(cam.quaternion)
   cam.updateMatrixWorld()
  }
  function project(x,y,z){
   let u=x*c+z*s,v=y*Math.cos(tilt)-(z*c-x*s)*Math.sin(tilt)
   if(three){
    const p=three.v.set(x,y,z).project(three.camera)
    u=p.x;v=p.y
   }
   return [W*(.5+.413*u),H*(.65-.56*v)]
  }
  const point=(i,j,h)=>project(2*i/(nx-1)-1,h*.78*sweep,(j/60-.5)*1.12)
  const line=(a,b)=>{ctx.moveTo(...a);ctx.lineTo(...b)}
  ctx.beginPath()
  for(let i=0;i<nx;i+=9)line(point(i,0,0),point(i,60,0))
  for(let j=0;j<=60;j+=6)line(point(0,j,0),point(nx-1,j,0))
  ctx.strokeStyle='#867ab746';ctx.stroke()
  let prev,marker
  for(let j=0;j<nz;j++){
   const pts=grid[j].map((v,i)=>point(i,j,height(v)))
   if(prev){
    ctx.beginPath()
    for(const [x,y] of pts)ctx.lineTo(x,y)
    for(let i=nx-1;i>=0;i--)ctx.lineTo(...prev[i])
    ctx.closePath()
    ctx.fillStyle='rgba(18,14,39,.66)';ctx.fill()
   }
   const grad=ctx.createLinearGradient(pts[0][0],0,pts.at(-1)[0],0)
   for(let i=0;i<nx;i+=2)grad.addColorStop(i/(nx-1),shades[j][i])
   ctx.beginPath()
   for(const [x,y] of pts)ctx.lineTo(x,y)
   ctx.strokeStyle=j===row?'#ffefd9':grad
   ctx.lineWidth=j===row?2:1.32;ctx.stroke()
   if(prev){
    ctx.beginPath()
    for(let i=0;i<nx;i+=3)line(prev[i],pts[i])
    ctx.lineWidth=.6;ctx.strokeStyle='#ba98ff66';ctx.stroke()
   }
   if(j===row)marker=pts[cursor]
   prev=pts
  }
  const [x,y]=marker
  ctx.beginPath();line(marker,[x,Math.max(6,y-48)])
  ctx.strokeStyle='#ffdeab';ctx.lineWidth=1;ctx.stroke()
  for(const size of [10,4]){
   ctx.beginPath();ctx.arc(x,y,size,0,Math.PI*2);ctx.fillStyle=size===4?'#fff5de':'#ffd09044';ctx.fill()
  }
  report(bars[endAt(cursor)].available_ns,72-row,sigma(endAt(cursor),72-row))
 }
 function tick(now){
  if(disposed)return
  frame=0
  if(play&&now-lastTick>115){cursor=(cursor+1)%nx;lastTick=now}
  sweep=motion.matches?1:1-Math.pow(1-Math.min(1,(now-born)/760),3)
  if(play&&!motion.matches)target=.84*Math.sin(cursor/(nx-1)*Math.PI*2)
  view+=(target-view)*.12
  paint()
  if(sweep<1||play||Math.abs(target-view)>.002)request()
 }
 function request(){if(!frame)frame=requestAnimationFrame(tick)}
 const resize=new ResizeObserver(()=>{
  W=canvas.clientWidth;H=canvas.clientHeight
  const d=Math.min(devicePixelRatio,2)
  canvas.width=W*d;canvas.height=H*d;ctx.setTransform(d,0,0,d,0,0)
  paint()
 })
 resize.observe(canvas)
 request()
 canvas.onpointerdown=canvas.onpointermove=e=>{
  if(e.pointerType==='touch'&&!e.buttons)return
  target=motion.matches?0:e.offsetX/W*2-1
  const angle=-.39+target*.17
  const u=(e.offsetX/W-.5)/.413
  const x=(u-(row/60-.5)*1.12*Math.sin(angle))/Math.cos(angle)
  cursor=Math.max(0,Math.min(nx-1,Math.round((x+1)*(nx-1)/2)))
  request()
 }
 canvas.onpointerleave=()=>{target=0;request()}
 canvas.onkeydown=e=>{
  if(!['ArrowLeft','ArrowRight'].includes(e.key))return
  e.preventDefault();cursor=Math.max(0,Math.min(nx-1,cursor+(e.key==='ArrowLeft'?-1:1)));request()
 }
 return {
  lookback(n){row=72-n;request()},
  toggle(){play=!play;if(!play)target=0;request();return play},
  stop(){disposed=true;cancelAnimationFrame(frame);resize.disconnect()}
 }
}
