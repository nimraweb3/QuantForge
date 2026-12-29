import type {ReactNode} from 'react'
import {Providers} from '@/components/Providers'
import './globals.css'
export const metadata={title:'QuantForge — Quantitative research lab',description:'Inspect strategy signals, trading costs and simulated order execution.'}
export default function Layout({children}:{children:ReactNode}){
 return <html lang="en"><body><Providers>{children}</Providers></body></html>
}
