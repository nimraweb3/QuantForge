<script lang="ts">
 import {onMount} from 'svelte'
 import {init,getInstanceByDom,connect} from 'echarts'
 onMount(()=>{
  let dispose=()=>{}
  Object.assign(window,{
   qfThree:()=>import('three'),
   qfChart(el:HTMLElement,series:[string,string,number[]][],times:string[],fmt:(n:number)=>string,height:number){
    getInstanceByDom(el)?.dispose();el.style.height=height+'px'
    const instance=init(el,undefined,{renderer:'canvas'})
    if(['returns','risk'].includes(el.id)){
     instance.group='performance'
     connect('performance')
    }
    const observer=new ResizeObserver(()=>{if(el.isConnected&&!instance.isDisposed())instance.resize();else{observer.disconnect();instance.dispose()}})
    observer.observe(el)
    instance.setOption({
     grid:{left:88,top:8,bottom:25,right:15},
     tooltip:{trigger:'axis',valueFormatter:fmt},
     xAxis:{type:'category',boundaryGap:false,data:times.map(t=>new Date(Number(t)/1e6).toISOString().slice(5,16).replace('T',' ')),axisLabel:{color:'#9baebe'}},
     yAxis:{type:'value',scale:true,splitNumber:height<120?2:5,axisLabel:{formatter:fmt,color:'#9baebe'},splitLine:{lineStyle:{color:'#29394b'}}},
     series:series.map(([name,color,data],i)=>({name,data,type:'line',color,showSymbol:false,animation:false,areaStyle:i?undefined:{opacity:0.1}}))
    })
   },
   async qfPreview(el:HTMLElement,code:string){
    const {editor}=await import('monaco-editor/esm/vs/editor/editor.api')
    if(!el.isConnected)return
    dispose()
    el.replaceChildren()
    el.style.height='100px'
    const view=editor.create(el,{value:code,theme:'vs-dark',readOnly:true,automaticLayout:true,minimap:{enabled:false}})
    dispose=()=>view.dispose()
   }
  })
  const script=document.createElement('script')
  script.type='module'
  script.src='/terminal.js'
  document.body.append(script)
  return ()=>{dispose();script.remove()}
 })
</script>
<svelte:head><title>QuantForge · Research terminal</title><link rel="stylesheet" href="/terminal.css"/></svelte:head>
<div id="terminal">Loading research workspace…</div>
