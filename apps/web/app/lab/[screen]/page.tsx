import {notFound,redirect} from 'next/navigation'
import {logout,allowed} from '@/lib/auth'
import {screens,type Screen} from '@/lib/model'
import Workspace from '@/components/Workspace'
import '../workspace.css'

export const dynamic='force-dynamic'
type Props={params:Promise<{screen:string}>;searchParams:Promise<{run?:string;event?:string}>}
export default async function Lab({params,searchParams}:Props){
 const {screen}=await params
 const {run,event}=await searchParams
 if(!Object.hasOwn(screens,screen))notFound()
 if(!await allowed())redirect('/login')
 async function signOut(){
  'use server'
  await logout()
  redirect('/login')
 }
 return <Workspace screen={screen as Screen} requested={run||''} event={Number(event)||0}
  signOut={process.env.QF_ACCESS_KEY?<form action={signOut}><button>Sign out</button></form>:null}/>
}
