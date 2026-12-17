// TC-SP-03  FOE.R1 - First-Order Promotion Eligibility, rule 1  (test plan database TP-A)
// Needs TP-A attached first (python ../attach_db.py), the admin dashboard and the storefront running.
// Run: node TC-SP-03_FOE-R1.mjs   (from this folder or with its path)
import { run } from './spree_ui.mjs'

await run('^FE-00-FOE-R1$')
