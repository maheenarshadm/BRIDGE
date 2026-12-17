// TC-SP-04  FOE.R2 - First-Order Promotion Eligibility, rule 2  (test plan database TP-A)
// Needs TP-A attached first (python ../attach_db.py), the admin dashboard and the storefront running.
// Run: node TC-SP-04_FOE-R2.mjs   (from this folder or with its path)
import { run } from './spree_ui.mjs'

await run('^FE-00-FOE-R2$')
