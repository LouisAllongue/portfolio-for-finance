import os
from pathlib import Path
from datetime import date
import pandas as pd
from backtester import TARGET, run_monthly, export_results


class Momentum:
    features = ["ret_12_1"]

    def run(self, state):
        score = state.features["ret_12_1"].dropna()
        high = score[score > score.quantile(.8)]
        if high.empty:
            return pd.Series(dtype=float)
        return pd.Series(1 / len(high), index=high.index)


if __name__ == "__main__":
    data = Path(os.environ.get("CTF_DATA_DIR","public-ctf-data"))
    panel = pd.read_parquet(data / "ctff_chars.parquet",
                            columns=["id","eom","eom_ret",TARGET,*Momentum.features],
                            filters=[("eom_ret","<",date(2000,1,1))])
    runs = run_monthly(panel, Momentum, "1980-01-31", "1999-12-31", max_gross=1.)
    export_results("Long-only momentum", runs, "momentum.json")
