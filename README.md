# Portfolio for Finance

Which stock characteristics help predict next month’s returns? The [notebook](CTF_Backtester_Gross_EN.ipynb) explores 402 features, tracks missing data and changes in firm size, and shows which signals enter the portfolio.

Every five years, the strategy selects features using only prior data. Each month, it buys the top quintile of stocks by composite score and shorts the bottom quintile, with equal weights within each leg. The 1980–1999 walk-forward backtest produced an annualized **gross Sharpe ratio of 1.80**. The 2000–2023 test period remains unused.

## Run the notebook

Place the course files `ctff_chars.parquet`, `ctff_features.parquet`, and `ctff_daily_ret.parquet` in `public-ctf-data/` beside the notebook, or set `CTF_DATA_DIR` to their directory. From the repository root:

```sh
python -m pip install jupyterlab numpy pandas scipy pyarrow matplotlib
jupyter lab CTF_Backtester_Gross_EN.ipynb
```

Select **Run → Run All Cells** to reproduce the tables and figures.

Set `cost_rates_bps` in the walk-forward validation cell to compare execution assumptions. Keep 0 for the gross baseline. The defaults of 10 and 50 bp apply per dollar bought or sold. Each rate produces its own monthly ledger with traded value, costs, returns and equity.

## Add a strategy

Run the monthly engine from the repository root. Start with `python example_strategy.py` for a working long-only strategy on the course data. Copy its class and change the feature names and weight calculation. For a fitted model, implement the optional fit method below.

| Input | Exact contract |
|---|---|
| Panel | pandas DataFrame, one row per stock and month. Required columns are `id`, `eom` (formation month-end), `eom_ret` (following month-end), `ret_exc_lead1m` (realized excess return in decimal units), plus the strategy's predictors. Keep IDs consistent across dates. Supply only predictors available at formation. |
| Strategy factory | A class (or zero-argument callable with a `features` attribute). Declare `features = ["ret_12_1", ...]`. Each cost scenario receives a fresh strategy instance. |
| Optional training | `fit(self, history, asof)` updates the instance. History contains panel rows with realized return date at or before `asof`, including labels. Include training years in the input panel. `refit_months=None` fits once before the first decision. Use 60 for five-year development refits. |
| Decision | `run(self, state)` is called once per formation month. `state.asof` is the formation date. `state.features` contains only requested current predictors, indexed by stock ID. Missing characteristics may be NaN. `state.history` provides past labeled monthly rows and `state.holdings` gives drifted signed weights before rebalancing. Treat history as read-only. |
| Output | Return a pandas Series of finite target weights indexed by eligible IDs. Omitted stocks go to zero. An empty Series closes all holdings. Example for a selected pair: `pd.Series({id_a: -0.4, id_b: 0.6})`. An ML strategy converts predictions into weights before returning. |
| Limits | `max_gross` caps the sum of absolute weights. `max_abs_net` caps the absolute signed sum. Both default to 2. Set net limit to 0 for dollar neutrality. The engine raises on violations. |
| Costs and calendar | `costs=(0, 10, 50)` in basis points per dollar bought or sold. Dates delimit realized return months, inclusive. Supply a complete monthly evaluation window. Entries, exits and rebalancing execute monthly. Daily signals must be aggregated to formation dates upstream. |
| Result | A dictionary keyed by cost rate. Each value is a monthly ledger with gross/net excess returns, cost, two-sided traded value divided by opening equity, equity, and position counts. Drift uses excess returns with zero assumed cash accrual. |

```python
runs = run_monthly(panel, MyStrategy, "1980-01-31", "1999-12-31",
                   costs=(0, 5, 25), refit_months=60)
export_results("My strategy", runs, "my_strategy.json")
```

## View results

From `viewer/`, run `npm install` and `npm run dev`, then open the local URL printed by Vite. The page starts with the notebook's 1980–1999 composite. Choose a cost scenario or open a JSON file produced by `export_results` to inspect another strategy. Uploaded files are processed in the browser. Rerunning the notebook refreshes the bundled baseline.

The overview, distribution, path and ranking panels adapt the [Prosperity 4 Monte Carlo visualizer](https://github.com/chrispyroberts/imc-prosperity-4/tree/fac270e7ca2c41a396c2ecd06ab9c2b89c405dfe/visualizer/src/pages/montecarlo) to historical monthly returns. The histogram and best/worst months use the selected cost scenario. The path chart compounds 500 reproducible circular block-bootstrap samples over 60 months. Each block contains up to 12 consecutive monthly net returns. The simulated range depends on the historical sample and block length.
