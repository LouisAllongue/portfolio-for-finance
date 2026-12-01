from dataclasses import dataclass
from pathlib import Path
import json

import numpy as np
import pandas as pd

TARGET = "ret_exc_lead1m"
COLUMNS = ["asof", "end", "gross", "traded", "cost", "net", "equity", "longs", "shorts"]


@dataclass
class State:
    asof: pd.Timestamp
    features: pd.DataFrame
    holdings: pd.Series
    history: pd.DataFrame | None = None

    @property
    def score(self):
        return self.features["score"]


class Quintiles:
    def run(self, state):
        score = state.score
        low, high = score.quantile([.2, .8])
        long, short = score.gt(high), score.lt(low)
        if not long.any() or not short.any():
            return pd.Series(dtype=float)
        return long / long.sum() - short / short.sum()


class Replay:
    def __init__(self, strategy, cost_bps=0, max_gross=2., max_abs_net=2.):
        if not np.isfinite([cost_bps, max_gross, max_abs_net]).all() or min(cost_bps, max_gross, max_abs_net) < 0:
            raise ValueError("Rates and exposure limits must be finite and nonnegative")
        self.strategy = strategy
        self.cost_rate = cost_bps / 10_000
        self.max_gross, self.max_abs_net = max_gross, max_abs_net
        self.positions = pd.Series(dtype=float)
        self.nav, self.last, self.log = 1., None, []

    def step(self, asof, end, features, realized, history=None):
        asof, end = pd.Timestamp(asof), pd.Timestamp(end)
        if not asof.is_month_end or asof + pd.offsets.MonthEnd() != end or self.last not in (None, asof):
            raise ValueError("Expected consecutive month ends")
        if isinstance(features, pd.Series):
            features = features.to_frame("score")
        if not features.index.is_unique or not realized.index.is_unique or set(features.index) != set(realized.index):
            raise ValueError("Features and realized returns need the same unique stock IDs")
        if TARGET in features or (history is not None and (history.eom_ret > asof).any()):
            raise ValueError("Future labels cannot be passed to the strategy")
        state = State(asof, features.copy(), self.positions.copy(), history)
        weights = self.strategy.run(state)
        if not isinstance(weights, pd.Series) or not weights.index.is_unique or not weights.index.isin(features.index).all():
            raise ValueError("Return a Series with unique eligible stock IDs")
        w = weights.astype(float).reindex(features.index, fill_value=0.)
        if not np.isfinite(w).all() or w.abs().sum() > self.max_gross + 1e-8 or abs(w.sum()) > self.max_abs_net + 1e-8:
            raise ValueError("Invalid weight or exposure limit exceeded")
        r = realized.reindex(w.index)
        if not np.isfinite(r[w.ne(0)]).all():
            raise ValueError("Missing or non-finite realized return for a held stock")
        r = r.where(w.ne(0), 0.)
        traded = w.sub(self.positions, fill_value=0.).abs().sum()
        gross = w.dot(r)
        cost = traded * self.cost_rate
        net = gross - cost
        if net <= -1:
            raise ValueError("Portfolio equity exhausted")
        self.positions = w * (1+r) / (1+net)
        self.nav *= 1+net
        self.last = end
        self.log.append((asof, end, gross, traded, cost, net, self.nav, (w>0).sum(), (w<0).sum()))


def run_monthly(panel, strategy_factory, start, end, costs=(0,10,50), refit_months=None, **limits):
    features = list(strategy_factory.features)
    keys = ["id", "eom", "eom_ret", TARGET]
    if set(features).intersection(keys) or len(set(features)) != len(features):
        raise ValueError("Declare unique predictor columns only")
    data = panel[keys + features].copy()
    for col in ("eom", "eom_ret"):
        data[col] = pd.to_datetime(data[col])
    data = data.loc[data.eom_ret <= pd.Timestamp(end)].sort_values("eom_ret").reset_index(drop=True)
    if data[keys[:3]].isna().any().any() or data.duplicated(["id","eom"]).any() or not data.eom.dt.is_month_end.all() or not (data.eom + pd.offsets.MonthEnd() == data.eom_ret).all():
        raise ValueError("Invalid stock-month keys or label dates")
    if refit_months is not None and (not isinstance(refit_months,int) or refit_months < 1):
        raise ValueError("refit_months must be a positive integer or None")
    accounts = {rate: Replay(strategy_factory(), rate, **limits) for rate in costs}
    if not accounts:
        raise ValueError("Provide at least one cost rate")
    months = pd.date_range(start, end, freq=pd.offsets.MonthEnd())
    if not len(months):
        raise ValueError("No evaluation months")
    for i, t in enumerate(months):
        asof = t - pd.offsets.MonthEnd()
        past_end = data.eom_ret.searchsorted(asof, side="right")
        history = data.iloc[:past_end]
        cross = data.iloc[past_end:data.eom_ret.searchsorted(t, side="right")].set_index("id")
        if cross.empty:
            raise ValueError(f"No data for {t:%Y-%m}")
        for account in accounts.values():
            fit = getattr(account.strategy,"fit",None)
            if fit and (i == 0 or (refit_months and i % refit_months == 0)):
                fit(history.copy(), asof)
            account.step(asof, t, cross[features], cross[TARGET], history.copy(deep=False))
    return {rate: pd.DataFrame(a.log, columns=COLUMNS).set_index("end") for rate,a in accounts.items()}


def export_results(name, ledgers, path):
    runs = []
    for rate, ledger in ledgers.items():
        rows = ledger.reset_index()[["end","gross","net","cost","traded","equity"]].copy()
        rows["end"] = pd.to_datetime(rows.end).dt.strftime("%Y-%m-%d")
        runs.append({"bps": rate, "months": rows.to_dict("records")})
    Path(path).write_text(json.dumps({"version":1,"strategy":name,"runs":runs},allow_nan=False),encoding="utf-8")
