// TC-SP-17  TPD.R2 - Promotion Tiered Percent Discount Selection, rule 2  (test plan database TP-A)
// Needs TP-A attached first (python ../attach_db.py), the admin dashboard and the storefront running.
// Run: node TC-SP-17_TPD-R2.mjs   (from this folder or with its path)
import { run } from './spree_ui.mjs'

await run('^FE-00-TPD-R2$')
