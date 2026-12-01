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
