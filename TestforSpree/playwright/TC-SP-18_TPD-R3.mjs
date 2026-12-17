// TC-SP-18  TPD.R3 - Promotion Tiered Percent Discount Selection, rule 3  (test plan database TP-A)
// Needs TP-A attached first (python ../attach_db.py), the admin dashboard and the storefront running.
// Run: node TC-SP-18_TPD-R3.mjs   (from this folder or with its path)
import { run } from './spree_ui.mjs'

await run('^FE-00-TPD-R3$')
