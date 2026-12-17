// TC-SP-13  ULE.R2 - Promotion Usage Limit Exceeded, rule 2  (test plan database TP-A)
// Needs TP-A attached first (python ../attach_db.py), the admin dashboard and the storefront running.
// Run: node TC-SP-13_ULE-R2.mjs   (from this folder or with its path)
import { run } from './spree_ui.mjs'

await run('^FE-00-ULE-R2$')
