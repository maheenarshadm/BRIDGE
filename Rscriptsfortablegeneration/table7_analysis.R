# Table 6 only. Read-only input; no files written.
args <- commandArgs(trailingOnly = TRUE)
path <- if (length(args)) args[1] else 'executionlog_alltechniques.csv'
d <- read.csv(path, stringsAsFactors = FALSE, check.names = FALSE)
keys <- c('case_study','budget','rep')
metrics <- as.vector(outer(c('databases','rules_verified','rules_in_scope','total_rows','total_bytes'), c('A','F','U'), paste, sep='_'))
stopifnot(all(c(keys,'technique','rule_id','verified',metrics) %in% names(d)))
b <- d[d$technique == 'BRIDGE', ]
stopifnot(nrow(b)>0, !anyDuplicated(b[c(keys,'rule_id')]), all(b$verified %in% c(0,1)))
r <- unique(b[c(keys,metrics)])
stopifnot(!anyDuplicated(r[keys]), !anyNA(r), all(r$rules_in_scope_U > 0))
for (s in c('A','F','U')) {
  stopifnot(all(r[[paste0('rules_in_scope_',s)]] > 0), all(r[[paste0('rules_verified_',s)]] >= 0), all(r[[paste0('rules_verified_',s)]] <= r[[paste0('rules_in_scope_',s)]]))
  r[[paste0('coverage_',s)]] <- 100*r[[paste0('rules_verified_',s)]]/r[[paste0('rules_in_scope_',s)]]
}
# Verify U counts against unchanged rule-level observations.
checks <- aggregate(verified ~ case_study + budget + rep, b, sum)
counts <- aggregate(rule_id ~ case_study + budget + rep, b, length)
z <- Reduce(function(x,y) merge(x,y,by=keys,all=TRUE),list(r,checks,counts))
stopifnot(!anyNA(z), all(z$verified == z$rules_verified_U), all(z$rule_id == z$rules_in_scope_U))
cs <- c('FLEX','jBilling','OpenMRS','Spree')
stopifnot(setequal(r$case_study,cs), setequal(r$budget,c(1,5,10)))
rows <- list()
for (c in cs) for (budget in c(1,5,10)) {
  x <- r[r$case_study == c & r$budget == budget, ]
  stopifnot(nrow(x)==30, setequal(x$rep,0:29))
  rows[[length(rows)+1L]] <- data.frame(Case.study=c,Budget=paste0(budget,'B'),
    Suite.A=mean(x$databases_A),Suite.F=mean(x$databases_F),Suite.U=mean(x$databases_U),
    Coverage.A=mean(x$coverage_A),Coverage.F=mean(x$coverage_F),Coverage.U=mean(x$coverage_U),
    Rows.U=mean(x$total_rows_U),KB.U=mean(x$total_bytes_U)/1024,check.names=FALSE)
}
table6 <- do.call(rbind,rows)
shown <- table6
for (nm in names(shown)[3:8]) shown[[nm]] <- sprintf('%.2f',shown[[nm]])
for (nm in names(shown)[9:10]) shown[[nm]] <- formatC(round(shown[[nm]]),format='f',digits=0,big.mark=',')
cat('TABLE 6 — Suite size, verified coverage (%) and database volume (U)\n')
print(shown,row.names=FALSE,right=TRUE)
