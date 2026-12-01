import React,{useMemo,useState} from 'react'
import {distribution,pathBands} from './research.js'

const percent = v => (v*100).toFixed(2)+'%'
function Histogram({rows}) {
  const bins = distribution(rows.map(r=>r.net))
  const max = Math.max(...bins.map(b=>b.count))
  return <section className="panel"><h2>Monthly return distribution</h2><p>Month count by net return</p>
  <svg viewBox="0 0 480 185" role="img" aria-label="Histogram of monthly net returns">
    {bins.map((b,i)=>{const h=120*b.count/max;return <g key={i}><rect x={15+i*28} y={147-h} width="25" height={h} fill={b.right<=0?'#ab715e':'#16796c'}/><text x={27+i*28} y={142-h} textAnchor="middle">{b.count||''}</text><title>{percent(b.left)} to {percent(b.right)} · {b.count} months</title></g>})}
    <text x="15" y="175">{percent(bins[0].left)}</text><text x="465" y="175" textAnchor="end">{percent(bins.at(-1).right)}</text>
  </svg></section>
}
function Paths({rows}) {
 const bands=useMemo(()=>pathBands(rows),[rows])
 const low=Math.min(...bands.map(b=>b[0])), high=Math.max(...bands.map(b=>b[2]))
 const xy=(i,v)=>(48+409*i/60)+','+(147-120*(v-low)/(high-low||1))
 const line=k=>bands.map((b,i)=>xy(i,b[k]))
 return <section className="panel"><h2>Five-year equity paths</h2><p>500 bootstrap paths · median and 5th–95th percentiles</p>
 <svg viewBox="0 0 480 185" role="img" aria-label="Range of simulated equity from an initial value of one"><polygon points={line(2).concat(line(0).reverse()).join(' ')} fill="#c0e0d7"/><polyline points={line(1).join(' ')} stroke="#116556"/><text x="3" y="32">{high.toFixed(1)}×</text><text x="3" y="150">{low.toFixed(1)}×</text><text x="48" y="175">Month 0</text><text x="457" y="175" textAnchor="end">Month 60</text></svg>
 <footer>Randomly joined blocks of up to 12 consecutive historical net returns, sampled with replacement and wrapped at the end of the series. Shading describes simulated outcomes.</footer></section>
}
export function Research({rows}) {
 const [side,setSide]=useState('Worst')
 const rank=[...rows].sort((a,b)=>side==='Worst'?a.net-b.net:b.net-a.net).slice(0,5)
 return <><div className="researchGrid"><Histogram rows={rows}/><Paths rows={rows}/></div>
 <section className="panel"><div className="bar"><h2>Ranked months</h2><div className="switch">{['Worst','Best'].map(v=><button key={v} aria-pressed={v===side} onClick={()=>setSide(v)}>{v}</button>)}</div></div><div className="scroll"><table><thead><tr>{['Month','Net return','Gross return','Trading cost','Traded / NAV'].map(v=><th key={v}>{v}</th>)}</tr></thead><tbody>{rank.map(r=><tr key={r.end}><td>{r.end}</td><td>{percent(r.net)}</td><td>{percent(r.gross)}</td><td>{percent(r.cost)}</td><td>{r.traded.toFixed(2)}×</td></tr>)}</tbody></table></div></section></>
}
