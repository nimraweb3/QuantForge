import type {ReactNode} from 'react'
export function Stats({items}:{items:[string,ReactNode][]}){
 return <dl className="stats">{items.map(([title,val])=><div key={title}><dt>{title}</dt><dd>{val}</dd></div>)}</dl>
}
export function Table({head,rows}:{head:string[];rows:ReactNode[][]}){
 return <div className="scroll"><table><thead><tr>{head.map(c=><th key={c}>{c}</th>)}</tr></thead>
 <tbody>{rows.map((row,i)=><tr key={i}>{row.map((v,j)=><td key={j}>{v}</td>)}</tr>)}</tbody></table>
 {!rows.length&&<p className="p-4">No matching records.</p>}</div>
}
export function Trend({data,color='#8bbcfe'}:{data:number[];color?:string}){
 const low=Math.min(...data),span=Math.max(...data)-low||1
 return <svg className="spark" viewBox="0 0 170 38" aria-hidden><polyline fill="none" stroke={color} strokeWidth="1.5" points={data.map((x,i)=>[169*i/(data.length-1),36-34*(x-low)/span].join(',')).join(' ')}/></svg>
}
