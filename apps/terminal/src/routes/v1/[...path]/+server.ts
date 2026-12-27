import {env} from '$env/dynamic/private'
import type {RequestHandler} from './$types'
import {error} from '@sveltejs/kit'
export const GET:RequestHandler = async ({params,request,url})=>{
 const path=params.path ?? ''
 if(!/^(bars|datasets|runs(\/[0-9a-f-]{36}(\/(export\.zip|cancel))?)?)$/.test(path))error(404)
 const post=request.method==='POST'
 if(post&&(request.headers.get('origin')!==url.origin||request.headers.get('content-type')!=='application/json'))error(403)
 return fetch((env.API_URL??'http://localhost:8080')+'/v1/'+path,{
  method:request.method,
  headers:{'Content-Type':'application/json','Idempotency-Key':request.headers.get('idempotency-key')??''},
  body:post?await request.text():undefined
 })
}
export const POST=GET
