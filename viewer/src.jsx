import React, {useEffect, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {scenario} from './scenario.js';
import {Research} from './Research.jsx';
import './style.css';

function readReport(data) {
  if (data.version !== 1 || typeof data.strategy !== 'string' || !Array.isArray(data.runs) || !data.runs.length) throw Error('Choose a version 1 backtest JSON export.');
  for (const run of data.runs) {
    if (!Number.isFinite(run.bps) || !Array.isArray(run.months) || !run.months.length || run.months.some(m =>
      !/^\d{4}-\d{2}-\d{2}$/.test(m.end) || !['equity','net','cost','gross','traded'].every(k => Number.isFinite(m[k])) || m.equity <= 0))
      throw Error('The export contains an invalid scenario or monthly observation.');
  }
  return data;
}
const pct = n => (n*100).toFixed(2)+'%';
const avg = a => a.reduce((s,n)=>s+n,0)/a.length;
function Chart({rows, drawdown}) {
 const [hover,setHover]=useState(null)
 const i=hover===null ? null : Math.min(rows.length-1,hover)
 const points=drawdown ? [0,...rows.map(m=>m.drawdown)] : [1,...rows.map(m=>m.equity)]
 const gross=[1,...rows.map(m=>m.grossEquity)]
 const domain=drawdown ? points : points.concat(gross)
 const transform=v=>drawdown?v:Math.log(v)
 const lo=transform(Math.min(...domain)), hi=transform(Math.max(...domain))
 const x=i=>58+815*i/rows.length, y=v=>234-202*(transform(v)-lo)/(hi-lo||1)
 const line=series=>series.map((v,j)=>x(j)+','+y(v)).join(' ')
 return <><div className="legend">{drawdown?'Drawdown from prior peak':<><i/> After costs <i className="muted"/> Gross</>}{i!==null&&<b>{rows[i].end} · {drawdown?pct(rows[i].drawdown):rows[i].equity.toFixed(2)+'×'}</b>}</div>
 <svg viewBox="0 0 900 266" role="img" aria-label={drawdown?'Net portfolio drawdown':'Gross and net equity on a log scale'} onPointerLeave={()=>setHover(null)} onPointerMove={e=>{const box=e.currentTarget.getBoundingClientRect();setHover(Math.max(0,Math.min(rows.length-1,Math.round(((e.clientX-box.left)/box.width*900-58)/815*rows.length)-1)))}}>
 {[0,1,2,3,4].map(k=>{const v=lo+(hi-lo)*k/4;const yy=234-202*k/4;return <g key={k}><line x1="58" x2="873" y1={yy} y2={yy}/><text x="49" y={yy+4} textAnchor="end">{drawdown?pct(v):Math.exp(v).toFixed(1)+'×'}</text></g>})}
 {!drawdown&&<polyline points={line(gross)} stroke="#8998ba" strokeDasharray="4 4"/>}
 <polyline points={line(points)} stroke="#007a65"/>{i!==null&&<circle cx={x(i+1)} cy={y(points[i+1])} r="4" fill="#007a65"/>}
 {[0,.25,.5,.75,1].map(f=><text key={f} x={58+815*f} y="257" textAnchor="middle">{rows[Math.round(f*(rows.length-1))].end.slice(0,7)}</text>)}</svg></>
}
function App(){
 const [report,setReport]=useState(null), [rate,setRate]=useState('0'), [err,error]=useState(''), [mode,setMode]=useState('Equity')
 const uploaded=React.useRef(false)
 useEffect(()=>{fetch(import.meta.env.BASE_URL+'baseline.json').then(r=>r.json()).then(readReport).then(d=>{if(!uploaded.current)setReport(d)}).catch(()=>{if(!uploaded.current)error('Open a results file to begin.')})},[])
 async function upload(e){try{const f=e.target.files[0];if(!f)return;const d=readReport(JSON.parse(await f.text()));uploaded.current=true;setReport(d);setRate(String(d.runs[0].bps));error('')}catch(ex){error(ex.message)}}
 let result,problem=''
 if(report){try{result=scenario(report,rate)}catch(ex){problem=ex.message}}
 const rows=result?.rows??[], mean=avg(rows.map(m=>m.net)), sd=Math.sqrt(rows.reduce((a,m)=>a+(m.net-mean)**2,0)/(rows.length-1))
 return <><header><div className="brand"><span className="mark">∿</span> Portfolio for Finance</div><label className="upload">↑ &nbsp; Open results<input type="file" accept=".json,application/json" onChange={upload}/></label></header><main>
 {err&&<p role="alert">{err}</p>}{report&&<><div className="heading"><div><p className="date">{report.runs[0].months[0].end} — {report.runs[0].months.at(-1).end}</p><h1>{report.strategy}</h1></div>
 <div className="cost"><label htmlFor="rate">Transaction cost per dollar traded</label><div><input id="rate" type="number" step="any" min="0" value={rate} onChange={e=>setRate(e.target.value)}/><b>bps</b></div></div></div>
 {problem&&<p role="alert">{problem}</p>}{result&&<>
 <div className="metrics">{[['Annualized Sharpe',sd>0?(Math.sqrt(12)*mean/sd).toFixed(2):'—'],['Mean monthly return',pct(mean)],['Maximum drawdown',pct(Math.min(...rows.map(m=>m.drawdown)))],['Monthly traded / NAV',avg(rows.map(m=>m.traded)).toFixed(2)+'×']].map(([label,v])=><div key={label}><small>{label}</small><strong>{v}</strong></div>)}</div>
 <section className="panel"><div className="bar"><h2>Portfolio performance</h2><div className="switch">{['Equity','Drawdown'].map(v=><button key={v} aria-pressed={mode===v} onClick={()=>setMode(v)}>{v}</button>)}</div></div>
 <Chart rows={rows} drawdown={mode==='Drawdown'}/><footer>{result.exact?'Engine replay':'Estimate using turnover and positions from the '+result.reference+' bp replay'} · {rate} bp · {rows.length} monthly observations{mode==='Equity'?' · logarithmic scale':''}</footer></section>
 <Research rows={rows}/>
 <section className="panel"><div className="bar"><h2>Monthly ledger</h2><small>Latest month first</small></div><div className="scroll"><table><thead><tr>{['Month','Gross return','Trading cost','Net return','Traded / NAV','Equity'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{[...rows].reverse().map(m=><tr key={m.end}><td>{m.end}</td><td>{pct(m.gross)}</td><td>{pct(m.cost)}</td><td className={m.net<0?'negative':'positive'}>{pct(m.net)}</td><td>{m.traded.toFixed(2)}×</td><td>{m.equity.toFixed(2)}×</td></tr>)}</tbody></table></div></section></>}</>}</main></>
}
createRoot(document.getElementById('root')).render(<App/>)
