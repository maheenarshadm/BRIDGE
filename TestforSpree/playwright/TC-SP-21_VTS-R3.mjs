// TC-SP-21  VTS.R3 - Price List Volume Adjustment Tier Selection, rule 3  (test plan database TP-A)
// Needs TP-A attached first (python ../attach_db.py), the admin dashboard and the storefront running.
// Run: node TC-SP-21_VTS-R3.mjs   (from this folder or with its path)
import { run } from './spree_ui.mjs'

await run('^FE-00-VTS-R3$')
