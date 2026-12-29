'use client'
import {useQuery} from '@tanstack/react-query'
import {create} from 'zustand'
import {persist} from 'zustand/middleware'
import type {Summary,Run,Bar} from './model'

export async function request<T>(path:string, init?:RequestInit):Promise<T>{
 const response=await fetch('/v1/'+path,init)
 if(response.status===401){location.assign('/login');throw Error('Session expired')}
 if(!response.ok)throw Error(response.status===422?'Check strategy inputs and execution limits.':`Request failed (${response.status}).`)
 return response.json()
}
export const useRuns=()=>useQuery({queryKey:['runs'],queryFn:()=>request<Summary[]>('runs'),refetchInterval:15000})
export const useBars=()=>useQuery({queryKey:['bars'],queryFn:()=>request<Bar[]>('bars'),staleTime:Infinity})
export const runQuery=(id:string)=>({queryKey:['report',id],queryFn:()=>request<Run>('runs/'+id),enabled:!!id,staleTime:Infinity})
export const useReport=(id:string)=>useQuery(runQuery(id))
type Prefs={width:number;last:string;days:number;set:(value:Partial<Pick<Prefs,'width'|'last'|'days'>>)=>void}
export const usePrefs=create<Prefs>()(persist(set=>({width:300,last:'',days:7,set}),{name:'quantforge.workspace.v1',skipHydration:true}))
