import {login} from '@/lib/auth'
import {redirect} from 'next/navigation'
export default async function Login({searchParams}:{searchParams:Promise<{invalid?:string}>}){
 async function signIn(form:FormData){
  'use server'
  const valid=await login(String(form.get('secret')||''))
  redirect(valid?'/lab/overview':'/login?invalid=1')
 }
 return <main className="login"><form action={signIn}>
  <h1>QuantForge</h1><p>Research workspace</p>
  <label>Workspace key<input name="secret" autoComplete="current-password" type="password" required maxLength={256}/></label>
  {(await searchParams).invalid&&<p role="alert">Check your key or retry in one minute.</p>}
  <button className="primary">Sign in</button>
 </form></main>
}
