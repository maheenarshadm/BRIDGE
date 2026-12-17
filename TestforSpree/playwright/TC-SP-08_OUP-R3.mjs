// TC-SP-08  OUP.R3 - One-Use-Per-User Promotion Eligibility, rule 3  (test plan database TP-A)
// Needs TP-A attached first (python ../attach_db.py), the admin dashboard and the storefront running.
// Run: node TC-SP-08_OUP-R3.mjs   (from this folder or with its path)
import { run } from './spree_ui.mjs'

await run('^FE-00-OUP-R3$')
