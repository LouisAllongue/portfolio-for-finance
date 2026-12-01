export function scenario(report, value) {
  const bps = Number(value)
  if (String(value).trim() === '' || !Number.isFinite(bps) || bps < 0)
    throw Error('Enter a nonnegative cost in basis points.')
  const reference = report.runs.find(r => r.bps === 0) ?? report.runs[0]
  const exact = report.runs.find(r => r.bps === bps)
  let equity = 1, grossEquity = 1, peak = 1
  const rows = (exact ?? reference).months.map(m => {
    const cost = exact ? m.cost : m.traded * bps / 10000
    const net = exact ? m.net : m.gross - cost
    equity = exact ? m.equity : equity * (1 + net)
    grossEquity *= 1 + m.gross
    if (!Number.isFinite(equity) || equity <= 0) throw Error('Capital is exhausted at this rate.')
    peak = Math.max(peak, equity)
    return {...m, cost, net, equity, grossEquity, drawdown: equity / peak - 1}
  })
  return {rows, exact: Boolean(exact), reference: reference.bps}
}
