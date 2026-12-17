# Read-only analysis of rule-level execution logs. Base R only.
# Usage: Rscript coverage_analysis.R 'execution_log_all_tech(1).csv'
args <- commandArgs(trailingOnly = TRUE)
input <- if (length(args)) args[1] else 'executionlog_alltechniques.csv'
raw <- read.csv(input, stringsAsFactors = FALSE)
cs <- c('FLEX','jBilling','OpenMRS','Spree')
tech <- c('BRIDGE','GM','GS','SR')
budgets <- c(1,5,10)
reps <- 0:29
key <- c('case_study','technique','budget','rep','rule_id')
stopifnot(all(c(key,'verified') %in% names(raw)),
          !anyNA(raw[c(key,'verified')]), !anyDuplicated(raw[key]),
          all(raw$verified %in% c(0,1)),
          setequal(raw$case_study,cs), setequal(raw$technique,tech),
          setequal(raw$budget,budgets), all(raw$rep %in% reps))
rules <- unique(raw[c('case_study','rule_id')])
expected <- expand.grid(technique=tech,budget=budgets,rep=reps,
                        stringsAsFactors=FALSE)
expected <- merge(rules,expected,by=NULL)
# Identify missing records using an explicit presence marker.
observed <- raw[key]; observed$present <- TRUE
check <- merge(expected,observed,by=key,all.x=TRUE)
missing <- check[is.na(check$present),key]
# if (nrow(missing)) {
#   cat('\nMissing rule records by run (not imputed):\n')
#   print(aggregate(rule_id ~ case_study + technique + budget + rep,
#                   missing,length),row.names=FALSE)
# }

# 1. Per-run percentages, held in memory. Exclude partial runs.
run_keys <- c('case_study','technique','budget','rep')
make_runs <- function(dat, universe) {
  totals <- aggregate(rule_id ~ case_study,universe,length)
  names(totals)[2] <- 'total_rules'
  groups <- merge(expand.grid(technique=tech,budget=budgets,rep=reps,
                              stringsAsFactors=FALSE),totals,by=NULL)
  dat$observed_rules <- 1L
  z <- aggregate(dat[c('verified','observed_rules')],dat[run_keys],sum)
  names(z)[names(z)=='verified'] <- 'covered_rules'
  z <- merge(groups,z,by=run_keys,all.x=TRUE)
  z <- z[!is.na(z$observed_rules) & z$observed_rules==z$total_rules,]
  z$coverage_pct <- 100*z$covered_rules/z$total_rules
  z
}
add_combined <- function(z, universe) {
  # Only combine repetitions with complete data for every case study.
  g <- c('technique','budget','rep')
  a <- aggregate(z[c('covered_rules','total_rules','observed_rules')],z[g],sum)
  a <- a[a$total_rules==nrow(universe),]
  a$case_study <- 'Combined'
  a$coverage_pct <- 100*a$covered_rules/a$total_rules
  rbind(z,a[names(z)])
}
processed <- add_combined(make_runs(raw,rules),rules)
#cat('\nComplete run counts:\n')
#print(with(processed,table(case_study,technique,budget)))

# Table A: budget blocks, mean per-run coverage.
coverage_table <- function(z) {
  out <- expand.grid(Case.study=c(cs,'Combined'), Budget=budgets,
                     stringsAsFactors=FALSE)
  for(t in tech) out[[t]] <- vapply(seq_len(nrow(out)),function(i) {
    x <- z$coverage_pct[z$case_study==out$Case.study[i] &
                         z$technique==t & z$budget==out$Budget[i]]
    if(length(x)) mean(x) else NA_real_
  },numeric(1))
  out
}
print_coverage <- function(x) {
  for(b in budgets) {
    cat('\nBudget ',b,'B\n',sep='')
    v <- x[x$Budget==b,c('Case.study',tech)]
    v$Case.study[v$Case.study=='Combined'] <- 'Aggregated'
    v[tech] <- lapply(v[tech],function(x) sprintf('%.2f',x))
    print(v,row.names=FALSE)
  }
}
aggregate_coverage <- coverage_table(processed)
cat('\nTABLE A — Overall coverage (%)\n'); print_coverage(aggregate_coverage)
# Table B: equal weight to each budget; all rules.
mean_coverage <- aggregate(aggregate_coverage[tech],
                           list(Case.study=aggregate_coverage$Case.study),mean)
mean_coverage <- mean_coverage[match(c(cs,'Combined'),mean_coverage$Case.study),]
cat('\nTABLE B — Mean overall coverage across budgets (%)\n')
print(transform(mean_coverage, BRIDGE=round(BRIDGE,2), GM=round(GM,2),
                GS=round(GS,2), SR=round(SR,2)),row.names=FALSE)

# 3. Normality (diagnostic only) and fixed nonparametric comparisons.
# Assumes independent runs. Do not use for a paired experimental design.
combined <- processed[processed$case_study=='Combined',]
normality <- do.call(rbind,lapply(split(combined,combined[c('case_study','technique','budget')],drop=TRUE),function(z) {
  x <- z$coverage_pct
  p <- if(length(x)>=3 && length(unique(x))>1) shapiro.test(x)$p.value else NA_real_
  data.frame(z[1,c('case_study','technique','budget')],n=length(x),p=p,
             status=if(is.na(p)) 'not applicable' else if(p<=.05) 'rejected' else 'not rejected')
}))
comparisons <- expand.grid(case_study='Combined',baseline=c('GM','GS','SR'),budget=budgets,stringsAsFactors=FALSE)
statistical_results <- do.call(rbind,lapply(seq_len(nrow(comparisons)),function(i) {
  r <- comparisons[i,]; z <- processed[processed$case_study==r$case_study & processed$budget==r$budget,]
  x <- z$coverage_pct[z$technique=='BRIDGE']; y <- z$coverage_pct[z$technique==r$baseline]
  stopifnot(length(x)>0,length(y)>0)
  # A12 counts wins plus half of ties, BRIDGE first.
  delta <- outer(x,y,'-'); A12 <- mean((delta>0)+0.5*(delta==0))
  p <- if(length(unique(c(x,y)))==1) 1 else wilcox.test(x,y,alternative='two.sided',paired=FALSE,exact=FALSE,correct=TRUE)$p.value
  data.frame(r,n_bridge=length(x),n_baseline=length(y),p=p,A12=A12)
}))
statistical_results$p_holm <- p.adjust(statistical_results$p,method='holm')
stat_table <- function(p_col='p') {
  out <- expand.grid(Baseline=c('GM','GS','SR'),Case.study='Combined',stringsAsFactors=FALSE)[c('Case.study','Baseline')]
  for(b in budgets) {
    z <- statistical_results[statistical_results$budget==b,]
    idx <- match(paste(out$Case.study,out$Baseline),paste(z$case_study,z$baseline))
    out[[paste0(b,'B p')]] <- sprintf('%.3e',z[[p_col]][idx])
    out[[paste0(b,'B A12')]] <- sprintf('%.2f',z$A12[idx])
  }
  out
}
# 4. Empirical rule classification, excluding SR from definition only.
# A rule is trivial iff all 270 expected records are present and verified.
# Missing classification records are an error, not evidence of difficulty.
ref <- raw[raw$technique %in% c('BRIDGE','GM','GS'),]
stopifnot(!any(missing$technique %in% c('BRIDGE','GM','GS')))
lo <- aggregate(verified ~ case_study + rule_id,ref,min)
hi <- aggregate(verified ~ case_study + rule_id,ref,max)
class <- merge(lo,hi,by=c('case_study','rule_id'),suffixes=c('_min','_max'))
class$empirical_class <- ifelse(class$verified_min==1,'trivial',
                               ifelse(class$verified_max==0,'unreachable','non-trivial'))
rule_classification <- class[c('case_study','rule_id','empirical_class')]
n <- table(factor(class$empirical_class,levels=c('trivial','non-trivial','unreachable')))
counts <- data.frame(Total=nrow(class),Trivial=unname(n[1]),
                     Non.trivial=unname(n[2]),Unreachable=unname(n[3]))
#cat('\nTABLE C — Combined empirical rule classification\n'); print(counts,row.names=FALSE)

# 5. Coverage restricted to the fixed empirical non-trivial subset.
# All four techniques evaluated on the SAME subset; SR does not define it.
hard <- class[class$empirical_class=='non-trivial',c('case_study','rule_id')]
stopifnot(nrow(hard)>0)
hard_raw <- merge(raw,hard,by=c('case_study','rule_id'))
hard_runs <- make_runs(hard_raw,hard)
# Preserve the complete original-run eligibility even if missing rows were trivial.
eligible <- unique(processed[processed$case_study=='Combined',c('technique','budget','rep')])
hard_runs <- merge(hard_runs,unique(processed[processed$case_study!='Combined',run_keys]),by=run_keys)
nontrivial_processed <- add_combined(hard_runs,hard)
nt_combined <- merge(nontrivial_processed[nontrivial_processed$case_study=='Combined',],eligible,by=c('technique','budget','rep'))
nontrivial_processed <- rbind(hard_runs,nt_combined[names(hard_runs)])
nontrivial_coverage <- coverage_table(nontrivial_processed)
cat('\nTABLE D — Non-trivial rule coverage (%)\n'); print_coverage(nontrivial_coverage)
cat('\nTABLE E — Combined all-rule coverage: raw p-values and A12\n'); print(stat_table(),row.names=FALSE)

case_studies <- c("FLEX", "jBilling", "OpenMRS",
                  "Spree")

baselines <- c("GM", "GS", "SR")
budgets <- c(1, 5, 10)

results <- list()
k <- 1

for (cs in case_studies) {
  for (baseline in baselines) {
    for (b in budgets) {

      x <- processed$coverage_pct[
        processed$case_study == cs &
        processed$technique == "BRIDGE" &
        processed$budget == b
      ]

      y <- processed$coverage_pct[
        processed$case_study == cs &
        processed$technique == baseline &
        processed$budget == b
      ]

      x <- x[is.finite(x)]
      y <- y[is.finite(y)]

      test <- wilcox.test(
        x, y,
        alternative = "two.sided",
        exact = FALSE,
        correct = TRUE
      )

      # Vargha-Delaney A12, with BRIDGE first
      differences <- outer(x, y, "-")

      A12 <- mean(differences > 0) +
             0.5 * mean(differences == 0)

      results[[k]] <- data.frame(
        case_study = cs,
        baseline = baseline,
        budget = b,
        n_bridge = length(x),
        n_baseline = length(y),
        p = test$p.value,
        A12 = A12
      )

      k <- k + 1
    }
  }
}

full_stats <- do.call(rbind, results)

# Multiple-comparison correction
full_stats$p_holm <- p.adjust(
  full_stats$p, method = "holm"
)

# Construct the publication-style table
publication_table <- unique(
  full_stats[c("case_study", "baseline")]
)

for (b in budgets) {

  sub <- full_stats[full_stats$budget == b, ]

  idx <- match(
    paste(publication_table$case_study,
          publication_table$baseline),
    paste(sub$case_study, sub$baseline)
  )

  publication_table[[paste0(b, "B p")]] <-
    sprintf("%.1e", sub$p_holm[idx])

  publication_table[[paste0(b, "B A12")]] <-
    sprintf("%.2f", sub$A12[idx])
}

cat("\nFULL STATISTICAL EVALUATION TABLE\n\n")

print(publication_table, row.names = FALSE)