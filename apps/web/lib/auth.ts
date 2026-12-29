import {cookies} from 'next/headers'
import {createClient} from 'redis'
import {randomBytes,timingSafeEqual,createHash} from 'node:crypto'

let pending:Promise<ReturnType<typeof createClient>>|undefined
export function cache(){
 if(!process.env.REDIS_URL)throw Error('Redis is required in authenticated mode.')
 if(!pending){
  const client=createClient({url:process.env.REDIS_URL,socket:{connectTimeout:2000,reconnectStrategy:false}})
  client.on('error',()=>{pending=undefined})
  pending=client.connect().then(()=>client).catch(error=>{pending=undefined;throw error})
 }
 return pending
}
const key='qf_session'
const digest=(value:string)=>createHash('sha256').update(value).digest()
const sessionKey=(id:string)=>'qf:session:'+digest(id).toString('hex')
export async function allowed(){
 if(!process.env.QF_ACCESS_KEY)return true
 const id=(await cookies()).get(key)?.value
 return !!id && (await (await cache()).exists(sessionKey(id)))===1
}
export async function login(secret:string){
 const configured=process.env.QF_ACCESS_KEY
 if(!configured)return true
 const db=await cache()
 const attempts=await db.incr('qf:login')
 if(attempts===1)await db.expire('qf:login',60)
 if(attempts>15||!timingSafeEqual(digest(secret),digest(configured)))return false
 const id=randomBytes(32).toString('hex'),seconds=28800
 await db.set(sessionKey(id),'active',{EX:seconds})
 ;(await cookies()).set(key,id,{httpOnly:true,secure:process.env.ORIGIN?.startsWith('https://')??false,sameSite:'strict',path:'/',maxAge:seconds})
 return true
}
export async function logout(){
 const jar=await cookies(),id=jar.get(key)?.value
 if(id&&process.env.REDIS_URL)await (await cache()).del(sessionKey(id))
 jar.delete(key)
}
