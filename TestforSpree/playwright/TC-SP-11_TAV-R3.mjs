// TC-SP-11  TAV.R3 - Promotion Temporal Availability, rule 3  (test plan database TP-A)
// Needs TP-A attached first (python ../attach_db.py), the admin dashboard and the storefront running.
// Run: node TC-SP-11_TAV-R3.mjs   (from this folder or with its path)
import { run } from './spree_ui.mjs'

await run('^FE-00-TAV-R3$')
