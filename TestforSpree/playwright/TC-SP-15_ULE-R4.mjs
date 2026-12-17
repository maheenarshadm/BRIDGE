// TC-SP-15  ULE.R4 - Promotion Usage Limit Exceeded, rule 4  (test plan database TP-A)
// Needs TP-A attached first (python ../attach_db.py), the admin dashboard and the storefront running.
// Run: node TC-SP-15_ULE-R4.mjs   (from this folder or with its path)
import { run } from './spree_ui.mjs'

await run('^FE-00-ULE-R4$')
