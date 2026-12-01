import React, {useEffect, useState} from 'react';
import {createRoot} from 'react-dom/client';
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
function Chart({rows}) {
  const values = [1,...rows.map(r=>r.equity)];
  const low=Math.min(...values), high=Math.max(...values);
  const x=i=>64+772*i/(values.length-1);
  const y=v=>195-165*(Math.log(v)-Math.log(low))/(Math.log(high/low)||1);
  return <svg viewBox="0 0 860 235" role="img" aria-label="Portfolio equity from a starting value of one, logarithmic scale">
    {[0,.5,1].map(f=>{let v=low*(high/low)**f;return <g key={f}><line x1="64" x2="836" y1={y(v)} y2={y(v)} stroke="#d4dbd6"/><text x="54" y={y(v)+4} textAnchor="end">{v.toFixed(2)}</text></g>})}
    <polyline fill="none" stroke="#146b58" strokeWidth="3" points={values.map((v,i)=>x(i)+','+y(v)).join(' ')}/>
    <text x="64" y="222">Start</text><text x="836" y="222" textAnchor="end">{rows.at(-1).end}</text></svg>
}
function App(){
 const [report,setReport]=useState(null), [index,select]=useState(0), [err,error]=useState('');
 useEffect(()=>{let active=true;fetch(import.meta.env.BASE_URL+'baseline.json').then(r=>r.json()).then(readReport).then(d=>active&&setReport(d)).catch(()=>active&&error('Load an exported report to begin.'));return ()=>{active=false}},[]);
 async function upload(e){try{let f=e.target.files[0];if(!f)return;const d=readReport(JSON.parse(await f.text()));setReport(d);select(0);error('')}catch(ex){error(ex.message)}}
 const rows=report?.runs[index].months||[], ret=rows.map(m=>m.net), mean=avg(ret), sd=Math.sqrt(ret.reduce((a,v)=>a+(v-mean)**2,0)/(ret.length-1));
 return <main><header><span>Portfolio for Finance</span><label>Open results JSON<input type="file" accept=".json,application/json" onChange={upload}/></label></header>{err&&<p role="alert">{err}</p>}{report&&<>
 <h1>{report.strategy}</h1><section className="controls"><span>{rows[0].end} — {rows.at(-1).end} · {rows.length} months</span><label>Cost per dollar traded <select value={index} onChange={e=>select(+e.target.value)}>{report.runs.map((r,i)=><option key={i} value={i}>{r.bps} bp</option>)}</select></label></section>
 <div className="stats">{[['Annualized Sharpe',sd>0?(Math.sqrt(12)*mean/sd).toFixed(2):'—'],['Mean monthly return',pct(mean)],['Monthly traded / NAV',avg(rows.map(m=>m.traded)).toFixed(2)+'×']].map(([k,v])=><div key={k}><small>{k}</small><strong>{v}</strong></div>)}</div>
 <h2>Portfolio equity</h2><p>Starting equity = 1 · log scale</p><Chart rows={rows}/>
 <h2>Monthly ledger</h2><div className="scroll"><table><thead><tr>{['Month','Gross return','Cost','Net return','Traded / NAV','Equity'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{rows.map(m=><tr key={m.end}><td>{m.end}</td>{[m.gross,m.cost,m.net].map((v,i)=><td key={i}>{pct(v)}</td>)}<td>{m.traded.toFixed(2)}×</td><td>{m.equity.toFixed(3)}</td></tr>)}</tbody></table></div></>}</main>
}
createRoot(document.getElementById('root')).render(<App/>);
