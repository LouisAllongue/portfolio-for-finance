export function distribution(values, bins = 16) {
  const low = Math.min(...values), high = Math.max(...values)
  const width = (high - low || 0.01) / bins
  const counts = Array(bins).fill(0)
  for (const v of values) counts[Math.min(bins - 1, Math.floor((v - low) / width))]++
  return counts.map((count,i) => ({count, left:low+i*width, right:low+(i+1)*width}))
}

export function pathBands(rows, horizon = 60, paths = 500) {
  let seed = 41
  function uniform() {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const years = Array.from({length:horizon+1}, () => [])
  const block = Math.min(12,rows.length)
  for (let p = 0; p < paths; p++) {
    let capital = 1, start = 0
    years[0].push(capital)
    for (let i = 0; i < horizon; i++) {
      if (i % block === 0) start = Math.floor(uniform()*rows.length)
      capital *= 1 + rows[(start + i % block) % rows.length].net
      years[i+1].push(capital)
    }
  }
  return years.map(values => {
    values.sort((a,b)=>a-b)
    return [.05,.5,.95].map(q => values[Math.floor(q*(paths-1))])
  })
}
