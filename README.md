# Portfolio for Finance

## How to launch

Use Node.js 20.19+ within the 20.x line, or Node.js 22.12 or newer. From the repository root, install the dashboard dependencies once and start Vite:

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. The dashboard opens with the bundled backtest results. On later launches, run `npm run dev` (or `npm start`). Use `npm run build` for the production bundle.

Which stock characteristics help predict next month’s returns? The [notebook](CTF_Backtester_Gross_EN.ipynb) explores 402 features, tracks missing data and changes in firm size, and shows which signals enter the portfolio.

Every five years, the strategy selects features using only prior data. Each month, it buys the top quintile of stocks by composite score and shorts the bottom quintile, with equal weights within each leg. The 1980–1999 walk-forward backtest produced an annualized **gross Sharpe ratio of 1.80**. The 2000–2023 test period remains unused.

## Run the notebook

Use Python 3.10 or newer. Place the course files `ctff_chars.parquet`, `ctff_features.parquet`, and `ctff_daily_ret.parquet` in `public-ctf-data/` beside the notebook, or set `CTF_DATA_DIR` to their directory. From the repository root:

```sh
python -m pip install jupyterlab numpy pandas scipy pyarrow matplotlib
jupyter lab CTF_Backtester_Gross_EN.ipynb
```

Select **Run → Run All Cells** to reproduce the tables and figures. To execute from the terminal without opening the Jupyter interface:

```sh
python -m jupyter nbconvert --to notebook --execute --ExecutePreprocessor.timeout=-1 --output /tmp/ctf-executed.ipynb CTF_Backtester_Gross_EN.ipynb
```

| If you see | Check |
|---|---|
| Parquet file missing | Set `CTF_DATA_DIR` to the directory containing the three course files. |
| Python import error | Install the dependencies in the same Python environment as the notebook kernel. |
| Vite command missing | Run `npm install` from the repository root. |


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

### Run a strategy end to end

From the repository root, `python example_strategy.py` writes `momentum.json`. The equivalent Python call below lets you choose the exact costs to replay. Replace `Momentum` with your own class and give its export a distinct name and filename.

```python
import os
from datetime import date
from pathlib import Path
import pandas as pd
from backtester import TARGET, export_results, run_monthly
from example_strategy import Momentum

data = Path(os.environ.get("CTF_DATA_DIR", "public-ctf-data"))
panel = pd.read_parquet(
    data / "ctff_chars.parquet",
    columns=["id", "eom", "eom_ret", TARGET, *Momentum.features],
    filters=[("eom_ret", "<", date(2000, 1, 1))],
)
runs = run_monthly(
    panel, Momentum, start="1980-01-31", end="1999-12-31",
    costs=(0, 7.5, 10, 50), refit_months=None, max_gross=1.0,
)
export_results("Long-only momentum", runs, "momentum.json")
```

### What a strategy sees each month

For the January 1980 return, the first decision is on **December 31, 1979**. The engine passes the December characteristics to `run(state)`. A fitted strategy can train on rows whose `eom_ret` is December 31 or earlier. The engine then applies January returns to the weights the strategy returned. Construct predictors using information available on the formation date. Fit scalers, imputers, feature selection and model coefficients inside the historical training window. Filtering a feature cross-section on next month's realized return would leak future information.

- **Pairs trading.** Store selected IDs and hedge ratios on the strategy instance. Compute entries and exits in `run` and return signed weights for both legs each month. Combine overlapping pairs into one weight per stock ID. Handle missing legs explicitly. Returning an empty Series closes the portfolio. Execution occurs at monthly rebalances.
- **Machine learning.** Declare predictor columns on the class. In `fit`, learn preprocessing and model parameters from `history`, using `history[TARGET]` as the label. In `run`, transform `state.features`, predict scores and convert those scores to finite portfolio weights. Preserve stock IDs when converting model arrays back into a Series. Seed stochastic models so cost scenarios are comparable.
- **Walk-forward baseline.** The notebook performs its own expanding-window feature selection every five years and passes the resulting score to `Replay.step`. New strategies can use `run_monthly` for scheduling. For a strict frozen test, fit once through December 1999, pass `refit_months=None` and keep learned parameters fixed inside `run`. Historical rows visible at each later decision continue to expand.

### How to check the accounting

Each account starts at equity 1 with zero holdings. Weights are fractions of opening equity. The engine lines up target and drifted weights by stock ID, counting entries, rebalances and exits from the eligible universe. The final ledger row marks open holdings to market.

| Ledger field | Calculation |
|---|---|
| `traded` | Sum of absolute changes from drifted weights to target weights. Opening a +1 long leg and a −1 short leg gives 2.0. |
| `gross` | Sum of target weights times realized stock excess returns. |
| `cost` | `traded * bps / 10_000`. At 10 bp, opening both legs costs 0.002, or 0.20% of opening equity. |
| `net`, `equity` | `net = gross - cost`. Closing equity equals opening equity times `1 + net`. |
| Next month's holdings | For each stock, `weight * (1 + stock_excess_return) / (1 + net)`. This uses the engine's zero-cash-rate drift approximation. |

A nonzero position requires a finite realized return. The engine raises on missing evaluation months, ineligible or duplicate output IDs, exposure breaches or exhausted equity. Cash is represented by unused portfolio capacity. Short weights assume borrow availability.

### Export contract and dashboard naming

`export_results(display_name, runs, path)` writes a version 1 JSON object with `strategy` (the exact chart title) and `runs` (one entry per cost rate). Each entry has numeric `bps` and chronological `months` with `end` in YYYY-MM-DD format and numeric `gross`, `net`, `cost`, `traded`, and `equity`. All returns and costs use decimals. Give each strategy its own display name when exporting. Renaming a Python class or JSON file alone leaves the embedded title unchanged.

## View results

From `viewer/`, run `npm install` and `npm run dev`, then open the local URL printed by Vite. The page starts with the notebook's 1980–1999 composite. Type a nonnegative cost in basis points (decimals are supported), or choose **Open results** to load another strategy. A rate present in the export uses that account’s exact replay. For another rate, the viewer estimates monthly costs using the 0 bp run’s traded volume (or the first run if 0 bp is absent) and compounds the adjusted returns. For exact results at a custom rate, add it to `costs`, rerun Python and open the new export. Uploaded files are processed in the browser. Rerunning the notebook refreshes the bundled baseline.

The overview, distribution, path and ranking panels adapt the [Prosperity 4 Monte Carlo visualizer](https://github.com/chrispyroberts/imc-prosperity-4/tree/fac270e7ca2c41a396c2ecd06ab9c2b89c405dfe/visualizer/src/pages/montecarlo) to historical monthly returns. The histogram and best/worst months use the selected cost scenario. The path chart compounds 500 reproducible circular block-bootstrap samples over 60 months. Each block contains up to 12 consecutive monthly net returns. The simulated range depends on the historical sample and block length.
