// TC-SP-09  TAV.R1 - Promotion Temporal Availability, rule 1  (test plan database TP-A)
// Needs TP-A attached first (python ../attach_db.py), the admin dashboard and the storefront running.
// Run: node TC-SP-09_TAV-R1.mjs   (from this folder or with its path)
import { run } from './spree_ui.mjs'

await run('^FE-00-TAV-R1$')
