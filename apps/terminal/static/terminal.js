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
const paths = {runs:'Research',compare:'Compare',lab:'Factor lab',replay:'Replay',agent:'Fee test'}
const glyph=path=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`
const folder=glyph('M3 6h7l2 2h9v11H3z M3 11h18')
const file=glyph('M5 3h10l4 4v14H5z M14 3v6h5 M9 13h6 M9 17h4')
function explorer(){
 const group=(label,items)=>`<details open><summary>${folder}${label}</summary>${items}</details>`
 const entry=(path,title,active=false,meta='')=>`<a class="treeItem ${active?'selected':''}" href="#${path}" title="${title}">${file}<span>${title}</span>${meta}</a>`
 const row=r=>entry('runs/'+r.run_id,runLabel(r),r.run_id===run.run_id,`<b class="${tone(r.metrics.net)}">${pct(r.metrics.net)}</b>`)
 return `<aside class="explorer">
  <div class="cap">Explorer<a href="#strategies/${run.run_id}" aria-label="Configure backtest">+</a></div>
  ${group('Datasets',entry('research/'+run.run_id,'SYN/USD  1h',route==='research'))}
  ${group('Strategies',['sma','hold'].map(k=>entry('strategies/'+run.run_id+'/'+k,label({strategy:k}),run.spec.strategy===k&&route!=='compare')).join(''))}
  ${group('Backtests',runs.map(row).join(''))}
  <div class="source">${glyph('M3 17V7l9-4 9 4v10l-9 4z M3 7l9 4 9-4 M12 11v10')}<div>Synthetic data<br><span>Jan 2024 · UTC</span></div></div>
 </aside>`
}
function runLabel(r){
 const s=r.spec
 return (s.strategy==='hold'?'Hold':'SMA '+s.fast+'/'+s.slow)+' · '+s.fee/100+' bp'
}
let runs,run,bars,marks,route,timer
const options = id => runs.map(r=>`<option value="${r.run_id}" ${r.run_id===id?'selected':''}>${name(r)}</option>`).join('')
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
  svg+=`<path stroke="#29394b" stroke-dasharray="3 4" d="M65 ${y(v)}H${w-20}"/><text y="${y(v)+4}" x="0">${format===usd?usd(Math.round(v/100)*100).split('.')[0]:format(v)}</text>`
 }
 const ticks=w<550?3:7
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
  if(!j)svg+=`<path d="${line}V${h-30}H65Z" fill="url(#${id}g)"/>`
  svg+=`<path d="${line}" stroke="${color}" fill="none" stroke-width="${j?1.4:2}" ${j?'stroke-dasharray="5 3"':''}/>`
 })
 el.innerHTML=svg+'<path class="cursor" stroke="#8299aa"/></svg><output hidden></output>'
 const out=el.querySelector('output'),cursor=el.querySelector('path.cursor')
 const synced = ['equity','dd'].includes(id)
 function highlight(i){
  cursor.setAttribute('d',`M${x(i)} 8V${h-30}`)
  out.hidden=false
  out.style.left=Math.max(0,Math.min(w-205,x(i)+6))+'px'
  out.innerHTML=date(times[i])+' UTC'+series.map(([k,c,d])=>`<br><span style="color:${c}">${k} &nbsp; ${format(d[i])}</span>`).join('')
 }
 el.highlight=highlight
 el.reset=()=>{out.hidden=true;cursor.removeAttribute('d')}
 const peer=()=>synced?$(id==='dd'?'#equity':'#dd'):null
 el.onpointermove=e=>{
  const i=Math.max(0,Math.min(n-1,Math.round((e.clientX-el.getBoundingClientRect().left-68)*(n-1)/(w-96))))
  highlight(i)
  peer()?.highlight?.(i)
 }
 el.onpointerleave=()=>{el.reset();peer()?.reset?.()}
}
const legend=series=>'<div class="keys">'+series.map(([key,color])=>`<span><i style="background:${color}"></i>${key}</span>`).join('')+'</div>'
const amber='#ffce59', violet='#9994ff'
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
 const ticks=Math.max(3,Math.floor(plot/95))
 for(let i=0;i<ticks;i++){
  const j=Math.floor(i*data.length/ticks)
  lines+=`<path d="M${x(j)} ${top}V${volumeBase}" />`
  tags+=label(Math.max(26,x(j)),H-12,utcLabel(data[j].open_ns))
 }
 for(let i=0;i<=6;i++){
  const v=hi-gap*i/6
  lines+=`<path d="M8 ${y(v)}H${plot+10}"/>`
  tags+=label(plot+16,y(v)+4,roundPrice(v))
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
  return `<g data-event="${e.i}" transform="translate(${x(j)},${vertical})" class="marker">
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
function overview(){
 const m=run.metrics,s=run.spec
 const nav=marks.map(r=>+r.nav_atoms)
 const series=[['Strategy',mint,nav],['SYN/USD',blue,marks.map(r=>s.cash*r.price_ticks/bars[0].open_ticks)]]
 const link=snapshot?snapshot.exports[run.run_id]:'/v1/runs/'+run.run_id+'/export.zip'
 const change=nav.at(-1)-s.cash
 const rows=items=>items.map(([key,value])=>`<dt>${key}</dt><dd>${value}</dd>`).join('')
 const daily=nav.filter((v,i)=>i%24===23).map((v,i)=>v/(i?nav[i*24-1]:s.cash)-1)
 const scale=Math.max(.00001,...daily.map(Math.abs))
 const days=daily.map((v,i)=>`<i class="${tone(v)}" style="height:${Math.max(2,48*Math.abs(v)/scale)}%;${v>=0?'bottom':'top'}:50%" title="Jan ${i+1} · ${pct(v)}"></i>`).join('')
 const strategy=s.strategy==='hold'?'Buy & hold':`SMA crossover <span class="config">${s.fast} / ${s.slow}</span>`
 $('.body').innerHTML=`
  <div class="title"><h1>${strategy}</h1>
   <div class="actions">
    <a class="btn" href="#compare/${run.run_id}">Compare runs</a>
    <a class="btn" download="quantforge-${short(run)}.zip" href="${link}"><svg viewBox="0 0 24 24"><path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/></svg>Export run</a>
   </div>
  </div>
  <div class="workspace">
   <section class="performance">
    <div class="flex">
     <div><small>Ending equity</small><div class="value">${usd(nav.at(-1))} <span class="${tone(change)}">${pct(m.net)}</span></div></div>
     <div class="ranges" aria-label="Chart range">${[7,14,31].map(d=>`<button data-days="${d}">${d===31?'1M':d+'D'}</button>`).join('')}</div>
    </div>
    <div class="flex legendRow">${legend(series)}<span class="muted" id="period"></span></div>
    <div class="chart" id="equity"></div>
    <div class="flex draw"><strong>Drawdown</strong><span class="loss">Max ${pct(m.drawdown)}</span></div>
    <div id="dd" class="chart"></div>
   </section>
   <section class="report">
    <h2>Run summary</h2>
    <dl>${rows([['Starting cash',usd(s.cash)],['Net P&L',`<span class="${tone(change)}">${change>0?'+':''}${usd(change)}</span>`],['Sharpe ratio',m.sharpe?.toFixed(2)??'—'],['Volatility',pct(m.volatility).replace('+','')],['Turnover',m.turnover.toFixed(2)+'×']])}</dl>
    <div class="flex"><h3>Daily returns</h3><span class="muted">${daily.filter(v=>v>0).length} up days</span></div>
    <div class="days">${days}</div>
    <div class="flex"><h3>Execution</h3><a class="edit" href="#strategies/${run.run_id}">Edit inputs</a></div>
    <dl>${rows([['Target position',s.lots+' lots'],['Fee / slippage',s.fee/100+' / '+s.slip/100+' bp'],['Total fees',usd(m.fees)],['Fills',m.fills]])}</dl>
   </section>
  </div>
  <section class="panel ledger">
   <div class="tabs">${['Fills','Orders','Exposure','Settings','Manifest'].map(k=>`<button>${k}</button>`).join('')}</div>
   <div id="details"></div>
  </section>
  <details class="details"><summary>Metric definitions and assumptions</summary><p>Net return uses ending marked NAV after fees. Drawdown uses the highest NAV since inception. Sharpe uses hourly simple returns, zero risk-free rate, sample volatility and √8760. The index tracks SYN/USD from its first open without costs. Price protection is ±5%. The volume cap uses the previous hour. Positions remain marked at the last close.</p></details>`
 let peak=s.cash
 const dd=marks.map(r=>+r.nav_atoms/(peak=Math.max(peak,+r.nav_atoms))-1)
 const ranges=document.querySelectorAll('.ranges button')
 function redraw(days){
  ranges.forEach(btn=>btn.setAttribute('aria-pressed',String(+btn.dataset.days===days)))
  const start=-24*days,times=marks.slice(start).map(r=>r.event_ns)
  $('#period').textContent=(32-days)+'–31 Jan · hourly'
  chart('equity',series.map(([k,c,d])=>[k,c,d.slice(start)]),times,usd,268)
  chart('dd',[['Drawdown',pink,dd.slice(start)]],times,pct,108)
 }
 ranges.forEach(btn=>btn.onclick=()=>redraw(+btn.dataset.days))
 redraw(31)
 const tabs=document.querySelectorAll('.tabs button')
 const details=$('#details')
 function showLedger(index){
  tabs.forEach((btn,i)=>{
   btn.classList.toggle('chosen',i===index)
   btn.setAttribute('aria-pressed',String(i===index))
  })
  if(index===4){
   const pre=document.createElement('pre')
   pre.textContent=JSON.stringify({...run,events:undefined},null,2)
   details.replaceChildren(pre)
   return
  }
  if(index===3){
   details.innerHTML=table(['Setting','Value'],[
    ['Strategy',label(s)],['Starting cash',usd(s.cash)],['Position size',s.lots+' lots'],
    ['Fee',s.fee/100+' bp'],['Slippage',s.slip/100+' bp'],['Participation',s.cap/10000+'%'],
    ['Latency',s.latency/1e6+' ms'],['Time in force',s.tif.toUpperCase()]
   ])
   return
  }
  const events=run.events.map((event,i)=>({...event,i})).filter(e=>
   index===0?e.kind==='fill':index===1?!['mark','fill'].includes(e.kind):e.kind==='mark')
  details.innerHTML=`<div class="filters">
   <input type="search" placeholder="Search time, side or order" aria-label="Filter ledger">
   ${index!==2?'<select aria-label="Side"><option value="">Both sides</option><option value="buy">Buys</option><option value="sell">Sells</option></select>':''}
   <span class="muted" aria-live="polite"></span>
   <button id="sort">Newest first</button>
  </div><div id="records"></div>`
  const input=details.querySelector('input'),side=details.querySelector('select')
  let newest=true
  function filter(){
   const query=input.value.trim().toLowerCase()
   const visible=events.filter(e=>(!side?.value||e.side===side.value)&&
    [date(e.event_ns),e.side,'#'+e.order_id,e.kind].some(v=>v.includes(query)))
   if(newest)visible.reverse()
   details.querySelector('.muted').textContent=visible.length+' of '+events.length
   const head=index===2?['Time · UTC','Lots','Cash','Reserved','NAV','Event']:
    ['Time · UTC','Order','Event','Side','Price / limit','Lots','Fee','Cash','Inspect']
   $('#records').innerHTML=table(head,visible.map(e=>{
    const replay=`<a href="#replay/${run.run_id}/${e.i}" class="edit">Replay</a>`
    return index===2?[date(e.event_ns),e.position,usd(e.cash_atoms),usd(e.reserved),usd(e.nav_atoms),replay]:
     [date(e.event_ns),'#'+e.order_id,e.kind,`<span class="${e.side==='buy'?'gain':'loss'}">${e.side}</span>`,usd(e.price_ticks),e.quantity_lots,usd(e.fee_atoms),usd(e.cash_atoms),replay]
   }))
  }
  input.oninput=filter
  if(side)side.onchange=filter
  $('#sort').onclick=()=>{
   newest=!newest
   $('#sort').textContent=newest?'Newest first':'Oldest first'
   filter()
  }
  filter()
 }
 tabs.forEach((btn,i)=>btn.onclick=()=>showLedger(i))
 showLedger(0)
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
 let other=runs.find(r=>r.run_id!==run.run_id&&r.spec.strategy===run.spec.strategy)||runs.find(r=>r.run_id!==run.run_id)
 $('.body').innerHTML=title('Compare runs','Normalized NAV · January 2024 · hourly UTC',`<select id="other">${options(other?.run_id)}</select>`)+'<div id="comparison"></div>'
 if(!other){$('#comparison').textContent='Create another run to compare.';return}
 $('#other').onchange=async()=>{
  const b=await api('runs/'+$('#other').value)
  const pair=[run,b],series=pair.map((r,i)=>[name(r),i?blue:mint,r.events.filter(e=>e.kind==='mark').map(e=>e.nav_atoms/r.spec.cash-1)])
  $('#comparison').innerHTML=panel(legend(series)+'<div id="returns" class="chart"></div>')+panel(table(['Run','Net','Drawdown','Fees','Fills','Turnover','Hourly CVaR 95%'],pair.map(r=>[name(r),pct(r.metrics.net),pct(r.metrics.drawdown),usd(r.metrics.fees),r.metrics.fills,r.metrics.turnover.toFixed(2)+'×',pct(r.metrics.cvar95)])))+panel(table(['Parameter',short(run),short(b)],Object.keys(run.spec).filter(k=>run.spec[k]!==b.spec[k]).map(k=>[k,run.spec[k],b.spec[k]])))
  chart('returns',series,marks.map(r=>r.event_ns),pct,310)
 };await $('#other').onchange()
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
 $('.body').innerHTML=title(agent?'Fee sensitivity':'Strategy builder',agent?'Compare the same inputs at a higher transaction cost':'SYN/USD · January 2024 · hourly · bar_v1')+
 (agent?panel(`<h2>Test sensitivity to higher fees</h2><p>Baseline ${name(run)} returned ${pct(run.metrics.net)} after fees. Raise the fee by 10 bp and hold other inputs constant. Review net return, turnover and drawdown in Compare. One synthetic month provides limited evidence.</p><code>Evidence · ${run.canonical}</code>`):'')+
 panel(`<form><div class="grid"><label>Template<select name="strategy"><option value="sma">SMA crossover</option><option value="hold">Buy & hold</option></select></label><label>Time in force<select name="tif"><option value="gtc">GTC</option><option value="ioc">IOC</option></select></label>${Object.entries(fields).map(([k,l])=>`<label>${l}<input required type="number" name="${k}" value="${agent&&k==='fee'?Math.min(50000,s.fee+1000):s[k]}" min="${['fee','slip'].includes(k)?0:1}"></label>`).join('')}</div><div id="preview"></div><p id="feedback"></p><button class="primary" type="submit">${snapshot?'Download run spec':agent?'Approve & run':'Start simulation'}</button></form>${snapshot?'<p>Snapshot mode. Run python demo.py for interactive execution, or pass the downloaded JSON to python python/research.py.</p>':''}`)
 if(agent){const form=$('.body').innerHTML;feeStudy();$('.body').insertAdjacentHTML('beforeend','<div id="experiment">'+form+'</div>')}
 const f=$('form');f.elements.strategy.value=['hold','sma'].includes(location.hash.split('/')[2])?location.hash.split('/')[2]:s.strategy;f.elements.tif.value=s.tif
 if(agent){
  for(const field of f.elements){
   if(field.name&&field.name!=='fee')field.closest('label').hidden=true
  }
 }
 const params=()=>Object.fromEntries([...new FormData(f)].map(([k,v])=>[k,k in fields?Number(v):v]))
 f.oninput=()=>{
  const p=params(),code=p.strategy==='hold'?'target = '+p.lots:`target = SMA(close, ${p.fast}) > SMA(close, ${p.slow}) ? ${p.lots} : 0`
  $('#preview').innerHTML='<pre>'+code+'\n// Next eligible open · fee '+p.fee/100+' bp · adverse slip '+p.slip/100+' bp</pre>'
  window.qfPreview?.($('#preview'),code)
 }
 f.oninput()
 f.onsubmit=async e=>{
  e.preventDefault()
  const p=params(),msg=$('#feedback'),btn=f.querySelector('button')
  if(p.fast>=p.slow){msg.textContent='Fast window must be smaller than slow.';return}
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
async function render(){
 clearInterval(timer);timer=null
 try{
  const [page,key]=location.hash.slice(1).split('/')
  route=Object.hasOwn(paths,page)?page:'runs'
  runs=await api('runs');bars=await api('bars')
  if(!runs.length)throw Error('No published runs. Seed the workspace first.')
  run=await api('runs/'+(runs.find(r=>r.run_id===key)||runs[0]).run_id)
  marks=run.events.filter(r=>r.kind==='mark')
  const navigation=Object.entries(paths).map(([key,text])=>
   `<a class="${key===route?'active':''}" href="#${key}/${run.run_id}" ${key===route?'aria-current="page"':''}>${text}</a>`).join('')
  const link=snapshot?snapshot.exports[run.run_id]:'/v1/runs/'+run.run_id+'/export.zip'
  root.innerHTML=`
   <header>
    <a class="logo" href="#runs/${run.run_id}">
     <svg viewBox="0 0 32 32" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M9 2H22L30 10V22L26 26L30 30H21L12 21H20L22 22L24 20V12L19 8H12L7 13V20L11 24H14L20 30H9L1 22V10Z"/></svg>
     QuantForge
    </a>
    <nav aria-label="Research tools">${navigation}</nav>
    <div class="actions">
     <a class="btn" download="quantforge-${short(run)}.zip" href="${link}">${glyph('M12 15V3m-5 5 5-5 5 5M5 10H3v11h18V10h-2')}Export</a>
     <a class="primary" href="#strategies/${run.run_id}"><span aria-hidden="true">▶</span> Run backtest</a>
    </div>
   </header>
   <main class="shell">
    ${explorer()}
    <div class="compact"><label for="selectRun">Simulation</label><select id="selectRun">${options(run.run_id)}</select>
    <a href="#research/${run.run_id}">Data</a></div>
    <div class="body page-${route}"></div>
   </main>`
  $('#selectRun').onchange=e=>location.hash=route+'/'+e.target.value
  await ({runs:overview,research:market,strategies:editor,compare,agent:editor,lab,replay})[route]()
 }catch(err){root.textContent='Unable to load workspace. '+err.message}
}
window.addEventListener('hashchange',render)
render()
