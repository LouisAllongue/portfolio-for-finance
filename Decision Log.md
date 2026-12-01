---
tags: [course-note]
created: 2026-11-18
---
# Decision Log

## 2026-11-18 — Initial setup
Source brief is provisional. Adopt its stated 1952–1999 development period and 2000–2023 test period for planning. Final deadline and upload requirements need confirmation.
No model selection, parameter tuning, test-set analysis or trading performance calculation has been performed.

## Entry template
Date; decision; alternatives; economic/statistical reason; data and code version; training/validation evidence; responsible contributor; remaining uncertainty.

## 2026-12-01 — Development choices and overfitting

This retrospective entry covers the documented development runs. The baseline screened 402 characteristics using monthly rank ICs, at least 120 valid months and 50% average coverage. It considered the top 20 eligible signals by absolute mean IC, retained up to five with pairwise absolute correlations below 0.70, and averaged their signed ranks. Portfolios used equal weights within the two extreme quintiles. Expanding training windows preceded each five-year validation block from 1980 through 1999.

These cutoffs were design choices. The recorded runs contain no grid search over shortlist size, correlation threshold, quintile width or refit frequency. Earlier exploratory work examined seven illustrative features and their pre-2000 relationships with subsequent returns, including the later validation years. This retrospective record cannot establish independent preregistration.

We compared the first-ranked feature with the composite over the same validation months and retained the composite after observing its stronger results. We also compared ordinary quintile exits with buffered exits. Their gross annualized Sharpes were 1.80 and 1.74 respectively. We retained ordinary exits. The 10 bp and 50 bp scenarios assessed cost sensitivity. They are assumptions per dollar traded.

The walk-forward design limits look-ahead within each fold. Choosing among strategies after seeing their validation performance can still favor a specification that benefited from sampling noise. The reported 1.80 is a development estimate. Searching across 402 candidates also makes unusually strong historical ICs more likely by chance, and overlapping training windows limit the independence of repeated selections. The 2000–2023 period remains reserved for final evaluation.

### Turnover convention for group review

Use two-sided traded value divided by opening equity. The opening long and short legs together trade twice opening equity. Charge the scenario rate on buys and sells, and include liquidations of stocks leaving the universe. End the simulation at the final mark. Compare gross, 10 bp and 50 bp accounts using identical signals. The positive rates are provisional sensitivity assumptions. The group can revise them after reviewing execution evidence.
