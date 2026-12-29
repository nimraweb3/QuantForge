import {sculpture} from './sculpture.js'
import {mountain} from './terrain.js'
import allocation from './allocation.js'
const $ = s => document.querySelector(s)
const root = $('#terminal'), snapshot = window.QF
const mint='#40dabe', pink='#ff7c83', blue='#dea860'
const usd = n => (+n/100).toLocaleString('en-US',{style:'currency',currency:'USD'})
const pct = n => n==null?'—':(n>0?'+':'')+(100*n).toFixed(2)+'%'
const tone = n => n<0?'loss':'gain'
const date = n => new Date(Number(n)/1e6).toISOString().slice(5,16).replace('T',' ')
const label = s => s.strategy==='hold'?'Buy & hold':'SMA crossover'
const short = r => r.run_id.slice(-6).toUpperCase()
const name = r => '#'+short(r)+'  '+label(r.spec)+' / '+r.spec.fee/100+' bp'
const panel = body => '<section class="panel">'+body+'</section>'
const stats = rows => '<div class="stats">'+rows.map(([k,v,c=''])=>`<div class="stat"><small>${k}</small><b class="${c}">${v}</b></div>`).join('')+'</div>'
const table = (head,rows) => `<div class="scroll"><table><thead><tr>${head.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>'<tr>'+row.map(x=>`<td>${x}</td>`).join('')+'</tr>').join('')}</tbody></table>${rows.length?'':'<p>No records in this run.</p>'}</div>`
const title = (h,p,actions='')=>`<div class="title"><div><h1>${h}</h1><p>${p}</p></div><div class="actions">${actions}</div></div>`
const paths = {home:'Overview',runs:'Backtests',compare:'Compare',portfolio:'Portfolio',lab:'Factor lab',replay:'Replay',book:'Order book',agent:'Fee study',research:'Market data',strategies:'Builder'}
const glyph=path=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`
const icons={
 home:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 runs:'M3 4v16h18M6 14l5-6 4 4 6-8',
 compare:'M4 4v15h6V4zM14 10v9h6v-9z',
 portfolio:'M10 3a9 9 0 1 0 11 11H10z M14 3v7h7a8 8 0 0 0-7-7z',
 lab:'M8 3h8M10 3v7L4 20h16l-6-10V3M8 14h8',
 replay:'M4 8a9 9 0 1 1-1 7M3 3v6h6M10 8v8l6-4z',
 book:'M3 4h18v16H3zM12 4v16M3 9h18M3 14h18',
 agent:'M4 20L20 4M9 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M20 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
 research:'M4 6a8 3 0 1 0 16 0 8 3 0 1 0-16 0v12a8 3 0 0 0 16 0V6M4 12a8 3 0 0 0 16 0',
 strategies:'M8 6l-6 6 6 6M16 6l6 6-6 6M14 3l-4 18'
}
function runLabel(r){
 const s=r.spec
 return (s.strategy==='hold'?'Hold':'SMA '+s.fast+'/'+s.slow)+' · '+s.fee/100+' bp'
}
let runs,run,bars,marks,route,timer
const options = id => runs.map(r=>`<option value="${r.run_id}" ${r.run_id===id?'selected':''}>#${short(r)} ${runLabel(r)}</option>`).join('')
async function api(path,opts){
 if(snapshot){
  if(path==='bars')return snapshot.bars
  if(path==='runs')return snapshot.runs
  return snapshot.runs.find(r=>r.run_id===path.split('/')[1])
 }
 const response=await fetch('/v1/'+path,opts)
 if(!response.ok)throw Error('Request failed ('+response.status+'). Check the parameters and service.')
 return response.json()
}
function chart(id,series,times,format=usd,height=245,candles=null){
 const el=$('#'+id)
 if(!candles && window.qfChart){el.replaceChildren();return window.qfChart(el,series,times,format,height)}
 const w=Math.max(260,el.clientWidth),h=height,n=times.length
 const vals=candles?candles.flatMap(b=>[+b.high_ticks,+b.low_ticks]):series.flatMap(s=>s[2])
 const low=Math.min(...vals),high=Math.max(...vals),span=high-low||1
 const x=i=>68+i*(w-96)/Math.max(1,n-1),y=v=>12+(high-v)*(h-42)/span
 let svg=`<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${id} time series"><defs><linearGradient id="${id}g" x2="0" y2="1"><stop stop-color="${series[0][1]}" stop-opacity=".21"/><stop offset="1" stop-color="${series[0][1]}" stop-opacity=".01"/></linearGradient></defs>`
 for(let i=0;i<=4;i++){
  if(h<145&&i%2)continue
  let v=high-i*span/4
  svg+=`<path stroke="#29394b" stroke-dasharray="3 4" d="M65 ${y(v)}H${w-20}"/><text y="${y(v)+4}" x="8">${format===usd?usd(Math.round(v/100)*100).split('.')[0]:format(v)}</text>`
 }
 const ticks=Math.min(w<550?3:7,n>48?Math.ceil(n/24):6)
 for(let i=0;i<ticks;i++){
  let j=Math.round(i*(n-1)/(ticks-1))
  svg+=`<text x="${x(j)}" y="${h-6}" text-anchor="middle">${n>48?new Date(Number(times[j])/1e6).toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'}):date(times[j]).slice(6)}</text>`
 }
 if(candles) candles.forEach((b,i)=>{
  const color=+b.close_ticks>=+b.open_ticks?mint:pink
  svg+=`<path stroke="${color}" d="M${x(i)} ${y(+b.high_ticks)}V${y(+b.low_ticks)}"/><path stroke-width="${Math.max(1,(w-90)/n*.7)}" stroke="${color}" d="M${x(i)} ${y(+b.open_ticks)}V${y(+b.close_ticks)}"/>`
 })
 else series.forEach(([,color,data],j)=>{
  const line=data.map((v,i)=>(i?'L':'M')+x(i).toFixed(2)+' '+y(v).toFixed(2)).join('')
  if(!j&&series.length===1)svg+=`<path d="${line}V${h-30}H65Z" fill="url(#${id}g)"/>`
  svg+=`<path d="${line}" stroke="${color}" fill="none" stroke-width="${j?1.7:2}" ${j&&series.length<3?'stroke-dasharray="5 3"':''}/>`
 })
 el.innerHTML=svg+'<path class="cursor" stroke="#8299aa"/></svg><output hidden></output>'
 const out=el.querySelector('output'),cursor=el.querySelector('path.cursor')
 const peerId = {returns:'risk',risk:'returns'}[id]
 function highlight(i){
  cursor.setAttribute('d',`M${x(i)} 8V${h-30}`)
  out.hidden=false
  out.style.left=Math.max(0,Math.min(w-205,x(i)+6))+'px'
  out.innerHTML=date(times[i])+' UTC'+series.map(([k,c,d])=>`<br><span style="color:${c}">${k} &nbsp; ${format(d[i])}</span>`).join('')
 }
 el.highlight=highlight
 el.reset=()=>{out.hidden=true;cursor.removeAttribute('d')}
 const peer=()=>peerId?$('#'+peerId):null
 el.onpointermove=e=>{
  const i=Math.max(0,Math.min(n-1,Math.round((e.clientX-el.getBoundingClientRect().left-68)*(n-1)/(w-96))))
  highlight(i)
  peer()?.highlight?.(i)
 }
 el.onpointerleave=()=>{el.reset();peer()?.reset?.()}
}
const legend=series=>'<div class="keys">'+series.map(([key,color])=>`<span><i style="background:${color}"></i>${key}</span>`).join('')+'</div>'
const amber='#ffce59', violet='#789bff'
const roundPrice=ticks=>Number(ticks/100).toFixed(2)
const utcLabel=t=>new Date(+t/1e6).toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'})
function averages(window){
 let sum=0
 return bars.map((b,i)=>{
  sum+=+b.close_ticks
  if(i>=window)sum-=+bars[i-window].close_ticks
  return i+1<window?null:sum/window
 })
}
function priceChart(el,start,count,fills,selected,choose){
 const data=bars.slice(start,start+count)
 const W=Math.max(280,el.clientWidth),H=Math.max(300,el.clientHeight)
 const plot=W-74,top=55,bottom=H-96,volumeBase=H-35,dx=plot/data.length
 const x=i=>10+(i+.5)*dx
 const overlays=run.spec.strategy==='hold'?[]:[run.spec.fast,run.spec.slow].map((size,i)=>({
  label:'SMA '+size,color:i?violet:amber,values:averages(size).slice(start,start+count)
 }))
 const prices=data.flatMap(b=>[+b.low_ticks,+b.high_ticks]).concat(overlays.flatMap(o=>o.values.filter(v=>v!==null)))
 const lo=Math.min(...prices),hi=Math.max(...prices),gap=Math.max(1,hi-lo)
 const y=v=>top+14+(hi-v)*(bottom-top-30)/gap
 const maxVol=Math.max(1,...data.map(b=>+b.volume_lots))
 const label=(a,b,t,color='#a7b2bd',align='start')=>`<text x="${a}" y="${b}" fill="${color}" text-anchor="${align}">${t}</text>`
 let lines='',candles='',tags=''
 const ticks=Math.min(Math.floor(count/24),Math.max(2,Math.floor(plot/95)))
 for(let i=0;i<ticks;i++){
  const j=Math.floor(i*data.length/ticks)
  lines+=`<path d="M${x(j)} ${top}V${volumeBase}" />`
  tags+=label(Math.max(26,x(j)),H-12,utcLabel(data[j].open_ns))
 }
 for(let i=0;i<=6;i++){
  const v=hi-gap*i/6
  lines+=`<path d="M8 ${y(v)}H${plot+10}"/>`
  if(Math.abs(y(v)-y(+data.at(-1).close_ticks))>16)tags+=label(plot+16,y(v)+4,roundPrice(v))
 }
 data.forEach((b,i)=>{
  const open=y(+b.open_ticks),close=y(+b.close_ticks),color=+b.close_ticks>=+b.open_ticks?mint:pink
  const width=Math.max(.7,dx*.71),volume=+b.volume_lots/maxVol*45
  candles+=`<path stroke="${color}" d="M${x(i)} ${y(+b.high_ticks)}V${y(+b.low_ticks)}"/>
   <rect x="${x(i)-width/2}" y="${Math.min(open,close)}" width="${width}" height="${Math.max(1,Math.abs(close-open))}" fill="${color}"/>
   <rect x="${x(i)-width/2}" y="${volumeBase-volume}" width="${width}" height="${volume}" fill="${color}" opacity=".56"/>`
 })
 for(const o of overlays){
  const points=o.values.map((v,i)=>v===null?'':x(i)+','+y(v)).join(' ')
  candles+=`<polyline points="${points}" stroke="${o.color}" fill="none" stroke-width="1.7"/>`
 }
 const indexes=new Map(data.map((b,i)=>[b.open_ns,i]))
 const visible=fills.filter(e=>indexes.has(e.event_ns))
 const marks=visible.map(e=>{
  const j=indexes.get(e.event_ns),buy=e.side==='buy',b=data[j]
  const vertical=buy?y(+b.low_ticks)+10:y(+b.high_ticks)-10
  return `<g data-event="${e.i}" transform="translate(${x(j)},${vertical}) scale(${e.i===selected?.i?1:Math.min(1,Math.max(.42,dx/9))})" class="marker">
    <title>${e.side} ${e.quantity_lots} lots at ${usd(e.price_ticks)}</title>
    ${e.i===selected?.i?'<circle r="9" fill="#12181e" stroke="white"/>':''}
    <path d="M-6 5L0 -5L6 5Z" fill="${buy?mint:pink}" stroke="#0b1015" transform="rotate(${buy?0:180})"/>
   </g>`
 }).join('')
 const last=data.at(-1),endPrice=y(+last.close_ticks)
 const lastColor=+last.close_ticks>=+last.open_ticks?mint:pink
 el.innerHTML=`<svg viewBox="0 0 ${W} ${H}" aria-label="Hourly candles with simulated fills and volume">
  <g stroke="#252d35">${lines}<path d="M7 ${bottom}H${plot+10} M7 ${volumeBase}H${plot+10}"/></g>
  ${tags}${candles}
  <path stroke="${lastColor}" opacity=".45" stroke-dasharray="3 4" d="M8 ${endPrice}H${plot+12}"/>
  <rect x="${plot+10}" y="${endPrice-10}" width="61" height="20" rx="2" fill="${lastColor}"/>
  ${label(plot+15,endPrice+4,roundPrice(last.close_ticks),'#071215')}
  <path id="hair" stroke="#8194a6" stroke-dasharray="4 4"/>
  ${marks}
 </svg><div class="readout"></div><span class="volume"></span>`
 function inspect(i){
  const b=data[i],v=el.querySelector('.readout')
  v.innerHTML=`<div>${['open','high','low','close'].map(k=>`${k[0].toUpperCase()} <b class="${tone(b.close_ticks-b.open_ticks)}">${roundPrice(b[k+'_ticks'])}</b>`).join('  ')} <span>${date(b.open_ns)} UTC</span></div>
  <div>${overlays.map(o=>`<span style="color:${o.color}">━ ${o.label} ${o.values[i]==null?'—':roundPrice(o.values[i])}</span>`).join(' ')}</div>`
  el.querySelector('.volume').textContent='Vol  '+b.volume_lots
 }
 inspect(data.length-1)
 el.onpointermove=e=>{
  const i=Math.max(0,Math.min(data.length-1,Math.floor((e.clientX-el.getBoundingClientRect().left-10)/dx)))
  el.querySelector('#hair').setAttribute('d',`M${x(i)} ${top}V${volumeBase}`)
  inspect(i)
 }
 el.onpointerleave=()=>{el.querySelector('#hair').removeAttribute('d');inspect(data.length-1)}
 el.onclick=e=>{
  const tag=e.target.closest('[data-event]')
  if(tag)choose(+tag.dataset.event)
 }
}
function pairs(items){
 return '<dl>'+items.map(([label,value])=>`<dt>${label}</dt><dd>${value}</dd>`).join('')+'</dl>'
}
function summary(){
 const m=run.metrics,s=run.spec
 return `<h2>Run summary</h2>${pairs([
  ['Strategy',label(s)],['Dataset','SYN/USD · 1h'],['Period','1–31 Jan 2024'],['Initial cash',usd(s.cash)],['Target',s.lots+' lots']
 ])}${pairs([
  ['Net return',`<span class="${tone(m.net)}">${pct(m.net)}</span>`],
  ['Ending equity',usd(marks.at(-1).nav_atoms)],['Sharpe ratio',m.sharpe?.toFixed(2)??'—'],
  ['Max drawdown',`<span class="loss">${pct(m.drawdown)}</span>`],
  ['Volatility',pct(m.volatility).replace('+','')],['Turnover',m.turnover.toFixed(2)+'×'],
  ['Total fills',m.fills],['Total fees',usd(m.fees)]
 ])}`
}
function overview(){
 const events=run.events.map((e,i)=>({...e,i}))
 const fills=events.filter(e=>e.kind==='fill')
 const orders=events.filter(e=>!['mark','fill'].includes(e.kind))
 let selected=fills.at(-1)||orders.at(-1),mode='Price',days=7,start=bars.length-days*24
 $('.body').innerHTML=`
 <div class="desk">
  <section class="plot">
   <div class="tools">
    <h1>${glyph('M3 3v18h18 M7 15l4-5 4 3 6-8')}SYN/USD <span>1h</span></h1>
    <div class="switch">${['Price','Equity','Drawdown'].map(t=>`<button>${t}</button>`).join('')}</div>
    <div class="ranges">${[3,7,14,31].map(d=>`<button data-days="${d}">${d===31?'All':d+'D'}</button>`).join('')}</div>
   </div>
   <div id="stage"></div>
   <div class="pan"><span>Jan 1</span><input aria-label="First hour" type="range" min="0" step="1" id="pan"><span>Jan 31</span></div>
  </section>
  <section class="ledger">
   <div class="tools">
    <div class="switch">${['Fills','Orders','Exposure','Manifest'].map(k=>`<button>${k}</button>`).join('')}</div>
    <div class="filters"><input type="search" aria-label="Filter ledger" placeholder="Find order"><select aria-label="Side"><option value="">All sides</option><option value="buy">Buy</option><option value="sell">Sell</option></select><button id="sort" aria-label="Reverse time order">↓</button></div>
   </div>
   <div id="records"></div>
  </section>
 </div>
 <aside class="inspector">${summary()}<div id="detail"></div></aside>`
 const stage=$('#stage'),pan=$('#pan'),records=$('#records')
 const input=$('.filters input'),side=$('.filters select')
 let list='Fills',newest=true
 function draw(){
  const count=days*24,end=start+count
  pan.max=bars.length-count
  pan.value=start
  pan.disabled=days===31
  document.querySelectorAll('.plot .switch button').forEach(btn=>btn.setAttribute('aria-pressed',btn.textContent===mode))
  document.querySelectorAll('.ranges button').forEach(btn=>btn.setAttribute('aria-pressed',+btn.dataset.days===days))
  stage.onpointermove=stage.onpointerleave=stage.onclick=null
  if(mode==='Price'){
   priceChart(stage,start,count,fills,selected,i=>choose(i,true))
   return
  }
  const nav=marks.map(e=>+e.nav_atoms)
  let peak=run.spec.cash
  const dd=nav.map(n=>n/(peak=Math.max(n,peak))-1)
  const lines=mode==='Equity'?[['Strategy',mint,nav],['SYN/USD index',amber,marks.map(r=>run.spec.cash*r.price_ticks/bars[0].open_ticks)]]:[['Drawdown',pink,dd]]
  stage.innerHTML=legend(lines)+'<div class="chart" id="metric"></div>'
  chart('metric',lines.map(([k,c,v])=>[k,c,v.slice(start,end)]),marks.slice(start,end).map(r=>r.event_ns),mode==='Equity'?usd:pct,Math.max(235,stage.clientHeight-55))
 }
 function detail(){
  const e=selected
  if(!e){$('#detail').textContent='No orders in this run.';return}
  const execution=e.kind==='fill'
  const prior=events.find(v=>v.order_id===e.order_id&&v.kind==='accepted')
  const done=fills.filter(v=>v.order_id===e.order_id&&v.i<=e.i).reduce((a,v)=>a+Number(v.quantity_lots),0)
  const status=execution?(done===+prior?.quantity_lots?'Filled':'Partial fill'):e.kind
  $('#detail').innerHTML=`<h2>Order detail</h2>${pairs([
   ['Order','#'+e.order_id],['Time (UTC)',date(e.event_ns)],
   ['Side',`<span class="${e.side==='buy'?'gain':'loss'}">${e.side.toUpperCase()}</span>`],
   ['Quantity',e.quantity_lots+' lots'],[execution?'Price':'Reference',usd(e.price_ticks)],
   ['Notional',execution?usd(e.price_ticks*e.quantity_lots):'—'],['Fee',usd(e.fee_atoms)],['Time in force',run.spec.tif.toUpperCase()],['Status',status]
  ])}<a class="inspect" href="#replay/${run.run_id}/${e.i}">Replay event ${e.i+1}</a>`
 }
 function choose(i,fromChart=false){
  selected=events[i]
  if(fromChart){
   list='Fills';input.value='';side.value='';filter()
  }else{
   const hour=bars.findIndex(b=>b.open_ns===selected.event_ns)
   if(hour>=0&&(hour<start||hour>=start+24*days))start=Math.max(0,Math.min(hour-days*12,bars.length-days*24))
   mode='Price'
  }
  records.querySelectorAll('tr[data-id]').forEach(r=>r.classList.toggle('selected',+r.dataset.id===i))
  const row=records.querySelector('tr.selected')
  if(fromChart&&row)row.scrollIntoView({block:'nearest'})
  draw();detail()
 }
 function filter(){
  document.querySelectorAll('.ledger .switch button').forEach(btn=>btn.setAttribute('aria-pressed',btn.textContent===list))
  $('.filters').hidden=!['Fills','Orders'].includes(list)
  if(list==='Manifest'){
   const pre=document.createElement('pre')
   pre.textContent=JSON.stringify({...run,events:undefined},null,2)
   records.replaceChildren(pre);return
  }
  if(list==='Exposure'){
   records.innerHTML=table(['Time · UTC','Lots','Cash','Reserved','NAV'],marks.map(e=>[date(e.event_ns),e.position,usd(e.cash_atoms),usd(e.reserved),usd(e.nav_atoms)]))
   return
  }
  const query=input.value.toLowerCase().trim()
  const visible=(list==='Fills'?fills:orders).filter(e=>(!side.value||e.side===side.value)&&[date(e.event_ns),'#'+e.order_id,e.side,e.kind].some(v=>v.includes(query)))
  if(newest)visible.reverse()
  records.innerHTML=table(['Order','Time · UTC','Side','Qty',list==='Fills'?'Price':'Ref.',list==='Fills'?'Notional':'State','Fee','Cash'],visible.map(e=>[
    `<button class="order" aria-label="Inspect event ${e.i+1}">#${e.order_id}</button>`,date(e.event_ns),
    `<span class="${e.side==='buy'?'gain':'loss'}">${e.side.toUpperCase()}</span>`,e.quantity_lots,usd(e.price_ticks),
    e.kind==='fill'?usd(e.price_ticks*e.quantity_lots):e.kind,usd(e.fee_atoms),usd(e.cash_atoms)
  ]))
  records.querySelectorAll('tbody tr').forEach((tr,j)=>{
   const e=visible[j]
   tr.dataset.id=e.i
   tr.classList.toggle('selected',e.i===selected?.i)
   tr.onclick=()=>choose(e.i)
  })
 }
 document.querySelectorAll('.plot .switch button').forEach(b=>b.onclick=()=>{mode=b.textContent;draw()})
 document.querySelectorAll('.ranges button').forEach(b=>b.onclick=()=>{days=+b.dataset.days;start=bars.length-days*24;draw()})
 document.querySelectorAll('.ledger .switch button').forEach(b=>b.onclick=()=>{list=b.textContent;filter()})
 pan.oninput=()=>{start=+pan.value;draw()}
 input.oninput=side.onchange=filter
 $('#sort').onclick=()=>{newest=!newest;$('#sort').textContent=newest?'↓':'↑';filter()}
 detail();filter();draw()
 window.onresize=draw
}
function market(){
 $('.body').innerHTML=title('Market data','SYN/USD · Synthetic spot · UTC')+stats([['Hourly bars',bars.length],['Gaps',run.dataset.gaps.length],['Tick','$0.01'],['Source','Seed 42']])+panel('<div class="flex"><h2>OHLC · 72 hours</h2><span id="window"></span></div><div id="market" class="chart"></div><input id="offset" aria-label="Start hour" type="range" min="0" max="672" value="0"><div id="rows"></div>')+panel('<h2>Dataset manifest</h2><pre>'+JSON.stringify(run.dataset,null,2)+'</pre>')
 $('#offset').oninput=()=>{
  let i=+$('#offset').value,b=bars.slice(i,i+72)
  $('#window').textContent=date(b[0].open_ns)+' → '+date(b.at(-1).available_ns)
  chart('market',['open','high','low','close'].map(k=>[k,mint,b.map(r=>+r[k+'_ticks'])]),b.map(r=>r.open_ns),usd,300,b)
  $('#rows').innerHTML=table(['Open · UTC','Open','High','Low','Close','Volume'],b.map(r=>[date(r.open_ns),...['open','high','low','close'].map(k=>usd(r[k+'_ticks'])),r.volume_lots]))
 };$('#offset').oninput()
}
async function compare(){
 const initial=[run,...runs.filter(r=>r.run_id!==run.run_id)].slice(0,3)
 const ids=initial.map(r=>r.run_id)
 const colors=[mint,amber,violet]
 const frame=$('.body')
 frame.innerHTML=`<section class="comparePlot">
  <div class="tools"><h1>${glyph('M3 3v18h18 M7 15l4-5 4 3 6-8')}Equity comparison</h1>
   <div class="ranges">${[1,3,7,14,31].map(d=>`<button data-days="${d}">${d===31?'All':d+'D'}</button>`).join('')}</div>
  </div>
  <div id="lineup"></div>
  <div id="returns" class="chart"></div>
  <div class="sectionLabel">Drawdown from peak</div><div id="risk" class="chart"></div>
 </section>
 <section class="matrix"><h2>Performance comparison <small>Full run · 1–31 Jan 2024</small></h2><div id="results"></div></section>`
 let days=31,rev=0
 async function paint(){
  const current=++rev
  const data=await Promise.all(ids.map(key=>key===run.run_id?run:api('runs/'+key)))
  if(!frame.isConnected||current!==rev)return
  const curves=data.map((r,i)=>{
   const marks=r.events.filter(e=>e.kind==='mark')
   let peak=r.spec.cash
   return {
    r,color:colors[i],times:marks.map(e=>e.event_ns),
    nav:marks.map(e=>e.nav_atoms/r.spec.cash),
    dd:marks.map(e=>e.nav_atoms/(peak=Math.max(peak,+e.nav_atoms))-1)
   }
  })
  if(curves.some(c=>c.times.join()!==curves[0].times.join())){
   frame.textContent='Runs have different sample times. Select matching intervals.'
   return
  }
  $('#lineup').innerHTML=curves.map(({r,color},i)=>`<label style="--series:${color}">
   <i></i><select aria-label="Comparison series ${i+1}">${runs.map(item=>`<option value="${item.run_id}" ${item.run_id===r.run_id?'selected':ids.includes(item.run_id)?'disabled':''}>${runLabel(item)} · #${short(item)}</option>`).join('')}</select>
   <b>${pct(r.metrics.net)}</b></label>`).join('')
  document.querySelectorAll('#lineup select').forEach((e,i)=>e.onchange=()=>{ids[i]=e.value;paint().catch(showError)})
  $('#results').innerHTML=table(['Strategy','Net return','Ending NAV','Sharpe','Max DD','Volatility','Turnover','Fills','Fee rate','Total fees'],curves.map(({r,color})=>{
   const m=r.metrics
   return [`<a href="#runs/${r.run_id}"><i style="background:${color}"></i>${runLabel(r)}</a>`,
    `<span class="${tone(m.net)}">${pct(m.net)}</span>`,usd(r.events.at(-1).nav_atoms),m.sharpe?.toFixed(2)??'—',
    `<span class="loss">${pct(m.drawdown)}</span>`,pct(m.volatility).replace('+',''),m.turnover.toFixed(2)+'×',m.fills,r.spec.fee/100+' bp',usd(m.fees)]
  }))
  const differences=Object.keys(run.spec).filter(k=>new Set(data.map(r=>r.spec[k])).size>1)
  if(differences.length)$('#results').insertAdjacentHTML('beforeend',`<details><summary>Input differences (${differences.length})</summary>${table(['Parameter',...data.map(r=>'#'+short(r))],differences.map(k=>[k,...data.map(r=>r.spec[k])]))}</details>`)
  const draw=()=>{
   const from=-days*24,times=curves[0].times.slice(from)
   const lines=k=>curves.map(c=>[runLabel(c.r),c.color,c[k].slice(from)])
   document.querySelectorAll('.ranges button').forEach(btn=>btn.setAttribute('aria-pressed',+btn.dataset.days===days))
   chart('returns',lines('nav'),times,x=>x.toFixed(4),Math.max(240,Math.round(innerHeight*.34)))
   chart('risk',lines('dd'),times,pct,132)
  }
  document.querySelectorAll('.ranges button').forEach(b=>b.onclick=()=>{days=+b.dataset.days;draw()})
  window.onresize=draw
  draw()
 }
 function showError(e){frame.textContent=e.message}
 await paint()
}
async function book(){
 const frame=$('.body')
 const stream=snapshot?snapshot.depth:await fetch('/depth.json').then(r=>r.json())
 if(!frame.isConnected)return
 frame.innerHTML=title('Order book','SYN/USD  /  Synthetic FIFO session  /  Independent of bar runs',
 '<select id="pace" aria-label="Playback speed"><option value="500">0.2x</option><option value="100" selected>1x</option><option value="50">2x</option></select><button id="advance">Step</button><button id="resume">Play</button>')+
 '<input id="clock" type="range" aria-label="Order sequence" min="0" max="'+(stream.length-1)+'" value="59"><div id="depth"></div>'
 const seek=$('#clock'), play=$('#resume')
 function draw(){
  const i=+seek.value,[id,buy,ioc,p,q,bids,asks,trades]=stream[i]
  const lots=rows=>rows.reduce((n,r)=>n+r[1],0)
  const bid=lots(bids),ask=lots(asks),ratio=bid/(bid+ask)
  const max=Math.max(...bids.concat(asks).map(r=>r[1]))
  const side=b=>b?'gain':'loss'
  const ladder=(rows,b)=>rows.map(([price,size,count])=>[
    `<span class="${side(b)}">${usd(price)}</span>`,
    `<span class="depthbar ${side(b)}" style="--size:${100*size/max}%">${size}</span>`,count])
  const fills=stream.slice(0,i+1).flatMap(([t,b,,,,,,matches],k)=>matches.map(([maker,price,size])=>[
    ((k+1)/10).toFixed(1),`<span class="${side(b)}">${b?'Buy':'Sell'}</span>`,usd(price),size,maker,t]))
  const filled=trades.reduce((n,r)=>n+r[2],0)
  $('#depth').innerHTML=stats([['Elapsed',((i+1)/10).toFixed(1)+' s'],['Best bid',usd(bids[0][0]),'gain'],['Best ask',usd(asks[0][0]),'loss'],['Spread',usd(asks[0][0]-bids[0][0])],['Imbalance',pct(2*ratio-1),tone(2*ratio-1)]])+
   '<div class="bookgrid">'+panel(`<h2>Depth &nbsp; / &nbsp; 10 levels</h2><div class="balance"><div style="width:${100*ratio}%"></div></div><div class="ladders">`+
    table(['Bid','Lots','Orders'],ladder(bids,true))+table(['Ask','Lots','Orders'],ladder(asks,false))+'</div>')+
   panel(`<h2>Incoming #${id} &nbsp; / &nbsp; ${ioc?'IOC':'GTC'}</h2><p>${buy?'Buy':'Sell'} ${q} lots at ${usd(p)} limit &nbsp; / &nbsp; ${filled} filled, ${q-filled} ${ioc?'expired':'resting'}</p><h2>Trade tape &nbsp; / &nbsp; ${fills.length} fills</h2>`+
   table(['Sec','Side','Price','Lots','Maker','Taker'],fills.reverse().slice(0,12)))+'</div>'
 }
 function stop(){clearInterval(timer);timer=null;play.textContent='Play'}
 function step(){seek.stepUp();draw();if(seek.value===seek.max)stop()}
 seek.oninput=()=>{stop();draw()}
 $('#advance').onclick=()=>{stop();step()}
 $('#pace').onchange=stop
 play.onclick=()=>{
  if(timer)return stop()
  if(seek.value===seek.max){seek.value=0;draw()}
  timer=setInterval(step,+$('#pace').value);play.textContent='Pause'
 }
 draw()
}
function replay(){
 $('.body').innerHTML=title('Event replay','Simulated bar journal · chronological events · UTC','<button id="play">Play</button><button id="step">Step →</button><select id="speed"><option value="500">1×</option><option value="100">5×</option><option value="25">20×</option></select>')+panel(`<input aria-label="Event" type="range" min="0" value="0" max="${run.events.length-1}" id="seek"><div id="tape"></div>`)
 const seek=$('#seek')
 seek.value=Number(location.hash.split('/')[2])||0
 seek.oninput=()=>{
  const i=+seek.value,r=run.events[i]
  $('#tape').innerHTML=stats([['Event',i+1],['Time',date(r.event_ns)],['Position',r.position],['Cash',usd(r.cash_atoms)],['Reserved',usd(r.reserved)]])+table(['UTC','Event','Order','Side','Price','Lots','Balance'],run.events.slice(Math.max(0,i-11),i+1).reverse().map(e=>[date(e.event_ns),e.kind,e.order_id,e.side,usd(e.price_ticks),e.quantity_lots,usd(e.cash_atoms)]))
 }
 const stop=()=>{clearInterval(timer);timer=null;$('#play').textContent='Play'}
 $('#step').onclick=()=>{if(+seek.value>=+seek.max)return stop();seek.stepUp();seek.oninput()}
 $('#play').onclick=()=>{if(timer)return stop();if(seek.value===seek.max)seek.value=0;timer=setInterval($('#step').onclick,+$('#speed').value);$('#play').textContent='Pause'}
 seek.oninput()
}
function portfolio(){
 const frame=$('.body')
 const second=runs.find(r=>r.spec.strategy!==run.spec.strategy)||runs.find(r=>r.run_id!==run.run_id)
 if(!second){frame.innerHTML=panel('Create a second backtest to compare allocations.');return}
 frame.innerHTML=title('Portfolio','Two strategy sleeves on SYN/USD  /  Long only  /  Passive weights after allocation',
 '<a class="btn" id="evidence" download="allocation.json">Save analysis</a>')+
 panel(`<div class="alloc"><label>A &nbsp;<select id="alpha">${options(run.run_id)}</select></label>
 <label>B &nbsp;<select id="beta">${options(second.run_id)}</select></label>
 <label>Training days &nbsp;<input id="split" type="range" min="3" max="28" value="21"></label></div>
 <div id="fit"></div><div id="growth" class="chart"></div>`)+'<div id="holdout"></div>'
 let request=0
 async function update(){
  const id=++request, keys=[$('#alpha').value,$('#beta').value], cut=24*$('#split').value
  const fit=$('#fit'),output=$('#holdout'),growth=$('#growth'),save=$('#evidence')
  save.removeAttribute('href')
  try{
   if(keys[0]===keys[1])throw Error('Choose two different runs.')
   const pair=await Promise.all(keys.map(k=>api('runs/'+k)))
   if(id!==request||!frame.isConnected)return
   const [a,b]=pair.map(r=>r.events.filter(e=>e.kind==='mark'))
   if(pair[0].dataset.sha256!==pair[1].dataset.sha256||a.some((v,i)=>v.event_ns!==b[i]?.event_ns))throw Error('Select runs with aligned data.')
   const rows=allocation(a.map(e=>+e.nav_atoms),b.map(e=>+e.nav_atoms),cut)
   const names=['Minimum variance','Equal weight','A only','B only']
   const times=a.slice(cut).map(e=>e.event_ns)
   const lines=rows.slice(0,2).map((r,i)=>[names[i],[mint,amber][i],r.curve])
   fit.innerHTML=stats([['Training',cut/24+' days'],['Holdout starts',date(times[0])+' UTC'],['Weight A',(100*rows[0].weight).toFixed(2)+'%'],['Weight B',(100*(1-rows[0].weight)).toFixed(2)+'%'],['Holdout return',pct(rows[0].net),tone(rows[0].net)]])+
    '<h2>Holdout growth &nbsp; / &nbsp; <span class="gain">Minimum variance</span> &nbsp; / &nbsp; <span style="color:'+amber+'">Equal weight</span></h2>'
   chart('growth',lines,times,pct,235)
   output.innerHTML=panel(table(['Allocation','Net return','Max drawdown','Hourly VaR 95%','Hourly CVaR 95%'],rows.map((r,i)=>[names[i],pct(r.net),pct(r.dd),pct(r.var95),pct(r.cvar)]))+
    '<p>Weights minimize hourly variance in training. One hourly return is excluded before evaluation. Sleeve NAVs include simulated costs. No additional allocation costs or rebalancing. Tail losses are historical estimates from this synthetic holdout.</p>')
   save.href='data:application/json,'+encodeURIComponent(JSON.stringify({model:'passive_pair_v1',runs:pair.map(r=>[r.run_id,r.canonical]),training_marks:cut,excluded_returns:1,times,names,rows}))
  }catch(err){if(id===request){fit.textContent=err.message;growth.replaceChildren();output.replaceChildren()}}
 }
 $('#alpha').onchange=$('#beta').onchange=$('#split').onchange=update
 return update()
}
function lab(){
 $('.body').innerHTML=title('Factor lab','Close-to-close momentum · feature available only after each close')+panel('<label>Lookback in hours<input type="range" min="2" max="96" value="24" id="lag"></label><div id="factor"></div><div id="momentum" class="chart"></div><p>Next-hour returns are evaluation labels only. Quintiles use the full sample for descriptive analysis.</p>')
 $('#lag').oninput=()=>{
  const lag=+$('#lag').value,rows=bars.slice(lag,-1).map((r,i)=>[r.close_ticks/bars[i].close_ticks-1,bars[i+lag+1].close_ticks/r.close_ticks-1,r.available_ns])
  const sorted=[...rows].sort((a,b)=>a[0]-b[0])
  $('#factor').innerHTML=stats([['Hours',lag],...Array.from({length:5},(_,i)=>{const q=sorted.slice(i*rows.length/5,(i+1)*rows.length/5);return ['Q'+(i+1)+' mean',pct(q.reduce((v,r)=>v+r[1],0)/q.length)]})])
  chart('momentum',[['Momentum',mint,rows.map(r=>r[0])]],rows.map(r=>r[2]),pct,280)
 };$('#lag').oninput()
}
function feeStudy(){
 const comparable = spec => Object.keys(run.spec).every(k=>k==='fee'||run.spec[k]===spec[k])
 const points = snapshot?snapshot.fees[run.spec.strategy].filter(r=>comparable(r.spec)):
  runs.filter(r=>comparable(r.spec)).map(r=>({...r,fee:r.spec.fee,digest:r.canonical}))
 const distinct=[...new Map(points.map(r=>[r.fee,r])).values()].sort((a,b)=>a.fee-b.fee)
 const max=Math.max(1,...distinct.map(r=>+r.metrics.fees))
 $('.body').innerHTML=title('Fee sensitivity',label(run.spec)+' · '+run.spec.lots+' lots · identical inputs except fees')+
  panel(`<div class="flex"><h2>Total fees by rate</h2><span class="muted">Baseline ${run.spec.fee/100} bp</span></div>
   <div class="feeBars">${distinct.map(r=>`<div class="${r.fee===run.spec.fee?'baseline':''}"><span>${r.fee/100} bp</span><i style="width:${100*r.metrics.fees/max}%"></i><span>${usd(r.metrics.fees)}</span></div>`).join('')}</div>`)+
  panel(table(['Fee rate','Net return','Δ vs baseline','Drawdown','Fills','Run evidence'],distinct.map(r=>[
   r.fee/100+' bp',pct(r.metrics.net),((r.metrics.net-run.metrics.net)*100).toFixed(2)+' pp',pct(r.metrics.drawdown),r.metrics.fills,
   snapshot?`<a class="edit" download="fee-${r.fee}.json" href="data:application/json,${encodeURIComponent(JSON.stringify(r))}">Save result</a>`:`<a class="edit" href="#runs/${r.run_id}">#${short(r)}</a>`
  ])))+
  '<p>Each row comes from a separate Rust replay on the same synthetic month. Differences are measured in percentage points.</p>'
}
function editor(){
 if(route==='agent'&&snapshot)return feeStudy()
 const agent=route==='agent',s=run.spec
 const fields={fast:'Fast window · hours',slow:'Slow window · hours',cash:'Starting cash · cents',lots:'Target lots',fee:'Fee · ppm',slip:'Slippage · ppm',cap:'Participation · ppm',latency:'Latency · ns'}
 $('.body').innerHTML=title(agent?'Fee sensitivity':'Strategy builder',agent?'Compare the same inputs at a higher transaction cost':'SYN/USD · January 2024 · hourly simulation')+
 (agent?panel(`<h2>Test sensitivity to higher fees</h2><p>Baseline ${name(run)} returned ${pct(run.metrics.net)} after fees. Raise the fee by 10 bp and hold other inputs constant. Review net return, turnover and drawdown in Compare. One synthetic month provides limited evidence.</p><code>Evidence · ${run.canonical}</code>`):'')+
 panel(`<form><div class="grid"><label>Template<select name="strategy"><option value="sma">SMA crossover</option><option value="hold">Buy & hold</option></select></label><label>Time in force<select name="tif"><option value="gtc">GTC</option><option value="ioc">IOC</option></select></label>${Object.entries(fields).map(([k,l])=>`<label>${l}<input required type="number" name="${k}" value="${agent&&k==='fee'?Math.min(50000,s.fee+1000):s[k]}" min="${['fee','slip'].includes(k)?0:1}"></label>`).join('')}</div><div id="preview"></div><p id="feedback"></p><button class="primary" type="submit">${snapshot?'Download run spec':agent?'Approve & run':'Start simulation'}</button></form>${snapshot?'<p>Snapshot mode. Run python demo.py for interactive execution, or pass the downloaded JSON to python python/research.py.</p>':''}`)
 if(agent){const form=$('form').outerHTML;feeStudy();$('.body').insertAdjacentHTML('beforeend',panel(form))}
 const f=$('form');f.elements.strategy.value=['hold','sma'].includes(location.hash.split('/')[2])?location.hash.split('/')[2]:s.strategy;f.elements.tif.value=s.tif
 if(agent){
  for(const field of f.elements){
   if(field.name&&field.name!=='fee')field.closest('label').hidden=true
  }
 }
 const params=()=>Object.fromEntries([...new FormData(f)].map(([k,v])=>[k,k in fields?Number(v):v]))
 f.oninput=()=>{
  const p=params()
  for(const key of ['fast','slow'])f.elements[key].closest('label').hidden=agent||p.strategy==='hold'
  const code=p.strategy==='hold'?'target = '+p.lots:`target = SMA(close, ${p.fast}) > SMA(close, ${p.slow}) ? ${p.lots} : 0`
  $('#preview').innerHTML='<pre>'+code+'\n// Next eligible open · fee '+p.fee/100+' bp · adverse slip '+p.slip/100+' bp</pre>'
  window.qfPreview?.($('#preview'),code)
 }
 f.oninput()
 f.onsubmit=async e=>{
  e.preventDefault()
  const p=params(),msg=$('#feedback'),btn=f.querySelector('button')
  if(p.strategy==='hold'){p.fast=s.fast;p.slow=s.slow}
  if(p.fast>=p.slow){msg.textContent='Fast window must be smaller than slow.';return}
  const limits={slow:500,cash:1e12,fee:50000,slip:50000,latency:86400000000000,cap:1000000,lots:1000000}
  for(const [k,max] of Object.entries(limits)){
   if(p[k]>max){msg.textContent=fields[k]+' must be at most '+max;return}
  }
  if(snapshot){const a=document.createElement('a');a.href='data:application/json,'+encodeURIComponent(JSON.stringify(p));a.download='spec.json';a.click();return}
  btn.disabled=true
  try{
   let job=await api('runs',{method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':crypto.randomUUID()},body:JSON.stringify(p)})
   for(let i=0;i<120&&['running','queued'].includes(job.state);i++){
    msg.textContent=job.state+'…';await new Promise(r=>setTimeout(r,500));job=await api('runs/'+job.run_id)
   }
   if(job.state!=='succeeded')throw Error('Run status: '+job.state)
   location.hash='runs/'+job.run_id
  }catch(err){msg.textContent=err.message}finally{btn.disabled=false}
 }
}
let disposeScene=()=>{}
function spark(values,color){
 const lo=Math.min(...values),span=Math.max(...values)-lo||1
 const d=values.map((v,i)=>(i?'L':'M')+(132*i/(values.length-1)).toFixed(1)+' '+(29-(v-lo)/span*26).toFixed(1)).join('')
 return `<svg viewBox="0 0 132 32" aria-hidden="true"><path d="${d}L132 32H0Z" fill="${color}" opacity=".09"/><path d="${d}" stroke="${color}" stroke-width="1.4" fill="none"/></svg>`
}
async function home(){
 const m=run.metrics,frame=$('.body'),id=run.run_id
 const net=marks.at(-1).nav_atoms
 const current=[run,...runs.filter(r=>r.run_id!==id)].slice(0,5)
 frame.innerHTML=`<div class="deskTitle"><h1>Research overview</h1><span>${glyph('M4 5h16v15H4z M8 3v4m8-4v4M4 10h16')} Jan 1 – 31, 2024</span></div>
 <section class="vista">
 <div class="summary">
 <div class="tagline"><i></i> SELECTED BACKTEST</div>
 <h2>${label(run.spec)}</h2>
 <div class="symbol">SYN/USD <em>/</em> 1h <em>/</em> ${run.spec.fee/100} bp fee</div>
 <div class="value" title="Ending equity">${usd(net)}</div>
 <div class="change ${tone(m.net)}">${pct(m.net)} <span>${usd(net-run.spec.cash)} P&L</span></div>
 <a class="openRun" href="#runs/${id}">View backtest ${glyph('M4 12h16m-6-6 6 6-6 6')}</a>
 </div>
 <div class="terrain">
 <div class="surfaceHead"><strong>Volatility surface</strong><select aria-label="Lookback hours" id="window">${[12,24,36,48,60,72].map(n=>`<option value="${n}" ${n===24?'selected':''}>${n}h</option>`).join('')}</select><button id="expand" aria-label="Expand volatility surface">${glyph('M9 4H4v5M15 4h5v5M4 15v5h5M20 15v5h-5')}</button><button id="motion" aria-label="Play surface">${glyph('M7 4v16l12-8z')}</button></div>
 <canvas id="mountain" tabindex="0" aria-label="Hourly log return volatility by date and lookback. Use arrow keys to inspect time."></canvas>
 <div class="surfaceFoot"><span class="scale">Low <i></i> High</span><span id="sample"></span></div>
 <div class="method" hidden>Time runs left to right. Lookbacks range from 72 hours at the back to 12 at the front. Height shows hourly log-return volatility. The mesh uses a centered 35-hour triangular smoother for display. The highlighted reading uses the exact trailing window. Move across the surface or use the arrow keys.</div>
 </div>
 </section>
 <section class="numbers">${[['Sharpe ratio',m.sharpe?.toFixed(2)??'—'],['Max drawdown',pct(m.drawdown)],['Annualized vol.',m.volatility==null?'—':(100*m.volatility).toFixed(2)+'%'],['Total fills',m.fills],['Fees paid',usd(m.fees)]].map(([k,v])=>`<div><span>${k}</span><b>${v}</b></div>`).join('')}</section>
 <div class="recent"><h2>Backtests <span>${runs.length}</span></h2><a href="#compare/${id}">Compare runs ${glyph('M6 18 18 6M6 6h12v12')}</a></div>
 <div class="runlist"></div>`
 const scene=mountain($('#mountain'),bars,(time,n,v)=>{
  $('#sample').textContent=date(time)+' UTC  /  '+v.toFixed(3)+'%'
 })
 const terrain=$('.terrain'),expand=$('#expand')
 const modal=document.createElement('dialog')
 modal.className='surfaceModal'
 modal.setAttribute('aria-label','Volatility surface detail')
 frame.append(modal)
 const reset=()=>{
  $('.vista').append(terrain)
  $('.method').hidden=true
  expand.setAttribute('aria-label','Expand volatility surface')
  expand.innerHTML=glyph('M9 4H4v5M15 4h5v5M4 15v5h5M20 15v5h-5')
  expand.focus({preventScroll:true})
 }
 modal.onclose=()=>{if(frame.isConnected)reset()}
 expand.onclick=()=>{
  if(modal.open)return modal.close()
  modal.append(terrain)
  $('.method').hidden=false
  expand.setAttribute('aria-label','Close surface')
  expand.innerHTML=glyph('M5 5l14 14M19 5 5 19')
  modal.showModal()
  $('#mountain').focus()
 }
 disposeScene=()=>{scene.stop();modal.onclose=null;modal.remove()}
 $('#window').onchange=e=>scene.lookback(+e.target.value)
 $('#motion').onclick=e=>{
  const playing=scene.toggle()
  e.currentTarget.innerHTML=glyph(playing?'M8 5v14m8-14v14':'M7 4v16l12-8z')
  e.currentTarget.setAttribute('aria-label',playing?'Pause surface':'Play surface')
 }
 const reports=await Promise.all(current.map(r=>r===run?run:api('runs/'+r.run_id)))
 if(!frame.isConnected)return
 $('.runlist').innerHTML=table(['Strategy','Equity curve','Net return','Sharpe','Drawdown','Fills',''],reports.map((r,i)=>{
  const nav=r.events.filter(e=>e.kind==='mark').map(e=>+e.nav_atoms)
  const ink=['#77b6ff','#78cfc4','#eeb280','#92aeff','#e68ba9'][i]
  return [`<a href="#home/${r.run_id}" style="--inkRun:${ink}"><i>${glyph(r.spec.strategy==='hold'?'M4 17l6-6 4 3 6-8M14 6h6v6':'M2 13h5l3-8 4 14 3-8h5')}</i><span>${label(r.spec)}<small>${r.spec.strategy==='hold'?'Long only':r.spec.fast+' / '+r.spec.slow} &nbsp; · &nbsp; ${r.spec.fee/100} bp</small></span></a>`,
  spark(nav.filter((_,j)=>j%5===0||j===nav.length-1),ink),`<b class="${tone(r.metrics.net)}">${pct(r.metrics.net)}</b>`,r.metrics.sharpe?.toFixed(2)??'—',pct(r.metrics.drawdown),r.metrics.fills,`<a aria-label="Inspect ${short(r)}" href="#runs/${r.run_id}">${glyph('M9 5l7 7-7 7')}</a>`]
 }))
}
const brand=`<svg viewBox="0 0 40 40" aria-hidden="true"><path fill="#155fed" d="M2 20 12 3h11L13 20l10 17H12Z"/><path fill="#083884" d="m17 20 10-17h10L27 20l10 17H27Z"/></svg>QuantForge`
function returnMap(){
 const host=$('#matrixDemo')
 let previous=run.spec.cash
 const cells=[]
 run.events.forEach((e,i)=>{
  if(e.kind!=='mark')return
  const value=+e.nav_atoms/previous-1
  cells.push({i,value,end:e.event_ns,nav:e.nav_atoms})
  previous=+e.nav_atoms
 })
 const peak=Math.max(1e-9,...cells.map(c=>Math.abs(c.value)))
 let selected=cells.findIndex(c=>Math.abs(c.value)===peak)
 if(selected<0)selected=0
 host.innerHTML=`<div class="mapTitle"><h3>Hourly returns</h3><span>Loss <i></i> Gain</span></div>
 <div class="heatLayout"><div class="yAxis"><span>00h</span><span>06h</span><span>12h</span><span>18h</span></div>
 <div id="heat" tabindex="0" role="group" aria-label="Hourly return by UTC day and hour. Use arrows to select a bar and Enter to replay.">
 ${cells.map(c=>`<i style="background:${c.value===0?'#1d3150':'color-mix(in srgb,'+(c.value<0?'#ff846d':'#44edcb')+' '+(16+84*Math.sqrt(Math.abs(c.value)/peak))+'%,#122544)'}"></i>`).join('')}</div>
 <div class="xAxis"><span>Jan 1</span><span>8</span><span>16</span><span>24</span><span>31</span></div></div>
 <div class="mapRead"><output></output><a id="jump">Replay hour ${glyph('M5 12h14m-6-6 6 6-6 6')}</a></div>`
 const grid=$('#heat'),jump=$('#jump')
 function show(n){
  grid.children[selected].classList.remove('picked')
  selected=n
  const {i,end,value,nav}=cells[n]
  grid.children[n].classList.add('picked')
  const details='Close ' +date(end)+' UTC  ·  '+pct(value)+'  ·  '+usd(nav)
  host.querySelector('output').textContent=details
  grid.setAttribute('aria-description',details)
  jump.href='#replay/'+run.run_id+'/'+i
 }
 function pick(e){
  const rect=grid.getBoundingClientRect()
  const idx=(value,size,count)=>Math.min(count-1,Math.max(0,Math.floor(value*count/size)))
  show(24*idx(e.clientX-rect.left,rect.width,31)+idx(e.clientY-rect.top,rect.height,24))
 }
 grid.onpointerdown=pick
 grid.onpointermove=e=>{if(e.pointerType==='mouse')pick(e)}
 grid.onkeydown=e=>{
  if(e.key==='Enter')return jump.click()
  const step={ArrowLeft:-24,ArrowRight:24,ArrowUp:-1,ArrowDown:1}[e.key]
  if(step){e.preventDefault();show(Math.max(0,Math.min(cells.length-1,selected+step)))}
 }
 show(selected)
}
function start(){
 const id=run.run_id,arrow=glyph('M4 12h16m-7-7 7 7-7 7'),external=glyph('M5 19 19 5M6 5h13v13')
 const repo='https://github.com/nimraweb3/QuantForge'
 root.dataset.view='start'
 root.innerHTML=`<div class="front">
 <div class="mast wrap">
  <a class="word" href="#start/${id}">${brand}</a>
  <div class="links"><a href="#runs/${id}">Backtests</a><a href="#portfolio/${id}">Portfolio</a><a href="#lab/${id}">Factor lab</a><button data-jump="method">Methodology</button></div>
  <a class="repository" href="${repo}" target="_blank" rel="noopener">GitHub ${external}</a>
  <a class="launch" href="#home/${id}">Open lab ${arrow}</a>
  <button id="menu" aria-expanded="false" aria-label="Menu">${glyph('M3 8h18M3 16h18')}</button>
 </div>
 <main>
 <div class="intro wrap">
  <section>
   <h1>Quantitative<br>research <em>lab.</em></h1>
   <p>Test a strategy on 744 hours of synthetic market data. Replay every fill and see how fees change the result.</p>
   <div class="calls"><a class="launch" id="enterLab" href="#home/${id}">Open the lab ${arrow}</a><button data-jump="study">Explore a backtest ${glyph('M12 4v16m-6-6 6 6 6-6')}</button></div>
  </section>
  <figure>
   <canvas id="glass" role="img" aria-label="Folded glass ring built from four-hour price changes in January 2024"></canvas>
   <figcaption><span>Fig. 01 &nbsp; / &nbsp; SYN/USD &nbsp; · &nbsp; 4h price changes</span><button id="still" aria-label="Pause sculpture">${glyph('M8 5v14m8-14v14')}</button></figcaption>
  </figure>
 </div>
 <section class="night" id="study"><div class="wrap">
  <div class="studyIntro"><div><small>SYNTHETIC &nbsp; / &nbsp; JAN 2024</small><h2>Inside a backtest</h2></div>
  <select id="strategyPick" aria-label="Backtest to explore">${options(id)}</select></div>
  <div class="studyBody"><div><h3>${label(run.spec)}</h3><p>${run.spec.strategy==='hold'?'Buy once and hold through the final bar.':`Enter when the ${run.spec.fast}-hour average rises above the ${run.spec.slow}-hour average. Exit when it falls below.`} The simulation charges ${run.spec.fee/100} basis points per fill.</p>
   <dl>${[['Net return',pct(run.metrics.net)],['Max drawdown',pct(run.metrics.drawdown)],['Fills',run.metrics.fills]].map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
   <a href="#runs/${id}">Inspect trades ${arrow}</a></div>
   <div id="matrixDemo"></div>
  </div>
 </div></section>
 <section class="methodology wrap" id="method"><h2>Methodology</h2><div>
 ${[
 ['What data does the lab use?','The SYN/USD sample contains 744 synthetic hourly candles for January 2024. The figures describe this simulation only.','research','Inspect the data'],
 ['How are trades simulated?','The Rust engine processes bars in order. Orders wait for an eligible open after signal latency. Available volume can split an order across several fills.','replay','Replay the journal'],
 ['How can I reproduce a result?',snapshot?'Open the lab and export a run. The archive contains the strategy settings, data, ledger and checksums. Use the local Rust application to run a new specification.':'Export the run from the lab to get the data, journal, parameters and checksums. Use the strategy builder to run your own variation.','strategies','Configure a strategy']
 ].map(([title,desc,path,link])=>`<details><summary>${title}</summary><p>${desc}</p><a href="#${path}/${id}">${link} ${arrow}</a></details>`).join('')}
 </div></section>
 </main>
 <footer class="wrap"><a href="#start/${id}" class="word">${brand}</a><span>${snapshot?'Portable report':'Research workspace'} &nbsp; / &nbsp; Synthetic data</span><a href="${repo}" target="_blank" rel="noopener">GitHub ${external}</a></footer>
 </div>`
 const scene=sculpture($('#glass'),bars)
 disposeScene=scene.stop
 let paused=false
 $('#still').onclick=e=>{
  paused=!paused;scene.pause(paused)
  const btn=e.currentTarget
  btn.innerHTML=glyph(paused?'M7 4v16l12-8z':'M8 5v14m8-14v14')
  btn.setAttribute('aria-label',paused?'Play sculpture':'Pause sculpture')
 }
 const menu=$('#menu')
 menu.onclick=()=>menu.setAttribute('aria-expanded',String($('.links').classList.toggle('opened')))
 for(const btn of root.querySelectorAll('[data-jump]'))btn.onclick=()=>{
  if($('.links').classList.contains('opened'))menu.click()
  document.getElementById(btn.dataset.jump).scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
 }
 $('#strategyPick').onchange=e=>location.hash='study/'+e.target.value
 returnMap()
 if(location.hash.startsWith('#study/'))$('#study').scrollIntoView()
}
async function render(){
 disposeScene();disposeScene=()=>{}
 clearInterval(timer);timer=null;window.onresize=null
 try{
  const [page='home',key]=(location.hash.slice(1)||'start').split('/')
  route=(Object.hasOwn(paths,page)||page==='strategies'||page==='research')?page:'runs'
  runs=await api('runs');bars=await api('bars')
  if(!runs.length)throw Error('No published runs. Seed the workspace first.')
  run=await api('runs/'+(runs.find(r=>r.run_id===key)||runs[0]).run_id)
  marks=run.events.filter(r=>r.kind==='mark')
  window.scrollTo(0,0)
  if(page==='start'||page==='study')return start()
  const groups=[['Workspace',['home','runs','compare','portfolio']],['Research',['research','strategies','lab','agent']],['Simulation',['replay','book']]]
  const navigation=groups.map(([name,list])=>'<small>'+name+'</small>'+list.map(key=>
   `<a class="${key===route?'active':''}" href="#${key}/${run.run_id}" ${key===route?'aria-current="page"':''}>${glyph(icons[key])}${paths[key]}</a>`).join('')).join('')
  const link=snapshot?snapshot.exports[run.run_id]:'/v1/runs/'+run.run_id+'/export.zip'
  root.dataset.view=route
  root.innerHTML=`
   <header>
    <aside class="rail">
     <a class="logo" href="#start/${run.run_id}">${brand}</a>
     <nav aria-label="Research tools">${navigation}</nav>
     <div class="dataset">${glyph(icons.research)}<span>Synthetic data<small>SYN/USD &nbsp; / &nbsp; 1h</small></span></div>
    </aside>
    <div class="crumb">${glyph('M3 5h18v14H3z M9 5v14')} Workspace <em>/</em> <strong>${paths[route]}</strong></div>
    <div class="actions">
     <a class="btn" download="quantforge-${short(run)}.zip" href="${link}">${glyph('M12 15V3m-5 5 5-5 5 5M5 10H3v11h18V10h-2')}Export</a>
     <a class="primary" href="#strategies/${run.run_id}">${glyph('M12 4v16M4 12h16')} ${snapshot?'Configure':'New backtest'}</a>
    </div>
   </header>
   <main class="shell">
    <div class="compact"><label for="selectRun">Backtest</label><select id="selectRun">${options(run.run_id)}</select>
    <a href="#home/${run.run_id}">Overview</a></div>
    <div class="body page-${route}"></div>
   </main>`
  $('nav .active')?.scrollIntoView({block:'nearest',inline:'nearest'})
  $('#selectRun').onchange=e=>location.hash=route+'/'+e.target.value
  await ({home,runs:overview,research:market,strategies:editor,compare,agent:editor,lab,replay,book,portfolio})[route]()
 }catch(err){root.textContent='Unable to load workspace. '+err.message}
}
window.addEventListener('hashchange',render)
render()
