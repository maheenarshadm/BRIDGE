# Running the R Analysis Scripts



Use a Python runtime and install R:

```python
!apt-get update -qq
!apt-get install -y r-base
```

Upload `executionlog_alltechniques.csv`, `coverage_analysisl.R`, and `table6_analysis.R` to `/content/`.

## 1. Coverage and statistical analysis

```python
!Rscript "/content/coverage_analysisl.R" "/content/executionlog_alltechniques.csv"
```

The script calculates:

- Table A: Overall verified rule coverage by case study, technique and budget.
- Table B: Mean overall coverage across budgets.
- Table C: Empirical trivial, non-trivial and unreached rule counts based on BRIDGE, GM and GS (printing is disabled by default).
- Table D: Non-trivial rule coverage.
- Table E: Combined Mann–Whitney U comparisons, Holm-adjusted p-values (9 comparisons) and Vargha–Delaney A12 effect sizes.
- Full statistical evaluation: Case-study-level comparisons with Holm-adjusted p-values (36 comparisons) and A12 effect sizes.

To display Table C, uncomment the line beginning with `#cat('\nTABLE C` in the R script.

## 2. Suite size, coverage and database volume analysis

```python
!Rscript "/content/table7_analysis(1).R" "/content/executionlog_alltechniquesX.csv"
```

The script generates Table 7 using BRIDGE records only. It reports mean suite sizes and verified rule coverage for A, F and U, and mean database volume (rows and KB) for U, by case study and budget.


