# jBilling BRIDGE test plan: black-box UI test scripts

Runs TC-JB-01..20 of "jBilling BRIDGE Test Plan (18 DMN rules)" against the real jBilling 3.0.1 UI in Microsoft Edge (Playwright).

## Run (PowerShell, from this folder; jBilling must be stopped)

    & .\jbilling_env\node\node.exe run.js all  # or A / B

$env:HEADED=1; & .\jbilling_env\node\node.exe run.js A  # watch the browser
Each session restores its arranged BRIDGE snapshot (snap_a_arranged / snap_b_arranged), starts jBilling, runs its cases, stops jBilling.
About 12 minutes per session (one jBilling restart for the ageing run).


.

## Files

run.js: test cases (one block per TC) and sessions. lib.js: jBilling start/stop, snapshot restore, psql, browser, login, recorder.
explore.js: page capture used to write the selectors.
