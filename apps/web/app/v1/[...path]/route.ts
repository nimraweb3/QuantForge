import {allowed,cache} from '@/lib/auth'
import type {NextRequest} from 'next/server'
type Context={params:Promise<{path:string[]}>}
async function proxy(req:NextRequest,ctx:Context){
 const path=(await ctx.params).path.join('/')
 const post=req.method==='POST'
 const valid=post?/^runs(?:\/[0-9a-f-]{36}\/cancel)?$/:/^(bars|datasets|runs(?:\/[0-9a-f-]{36}(?:\/export\.zip)?)?)$/
 if(!valid.test(path))return new Response(null,{status:404})
 if(!await allowed())return new Response(null,{status:401})
 const headers=new Headers()
 let body:string|undefined
 if(post){
  if(req.headers.get('origin')!==(process.env.ORIGIN||req.nextUrl.origin)||req.headers.get('content-type')!=='application/json')return new Response(null,{status:403})
  if(Number(req.headers.get('content-length')||0)>2048)return new Response(null,{status:413})
  body=await req.text()
  if(Buffer.byteLength(body)>2048)return new Response(null,{status:413})
  headers.set('Content-Type','application/json')
  headers.set('Idempotency-Key',req.headers.get('idempotency-key')||'')
 }
 const memo=process.env.REDIS_URL&&path==='bars'?await cache():null
 const stored=await memo?.get('qf:bars:v1')
 const out={'Cache-Control':'private, no-store','Content-Type':'application/json'}
 if(stored)return new Response(stored,{headers:out})
 try{
  const res=await fetch((process.env.API_URL||'http://127.0.0.1:8787')+'/v1/'+path,{method:req.method,headers,body,cache:'no-store',signal:AbortSignal.timeout(30000)})
  const data=await res.arrayBuffer()
  if(memo&&res.ok)await memo.set('qf:bars:v1',Buffer.from(data).toString(),{EX:300})
  if(path.endsWith('.zip')&&res.ok)return new Response(data,{headers:{...out,'Content-Type':'application/zip','Content-Disposition':'attachment; filename="quantforge-'+path.split('/')[1]+'.zip"'}})
  return new Response(data,{status:res.status,headers:out})
 }catch{return Response.json({error:'Research service unavailable'},{status:503})}
}
export {proxy as GET,proxy as POST}
