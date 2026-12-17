# Test Plan: Spree - DMN rule test cases on the test plan environment database

System under test: Spree 6 (commit 835e1ed), used through its admin dashboard and storefront.

## 1. Purpose and scope

For every Spree DMN rule (21 rules in 7 decision tables), a test case states the precondition (input taken from the test plan environment database), the entry point in Spree, and the result Spree must produce if it applies the rule.

## 2. Database used

The handover README identifies the prepared TP-A database as `TP-A.db` (source filename: `tp_rep_00.db`).

| **Database** | **File**     | **Rows loaded into Spree** | **Rules executed on it**                                                                                                                                                   |
|--------------|--------------|----------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| TP-A         | tp_rep_00.db | 61 of 61                   | 21: CGE.R1, CGE.R2, FOE.R1, FOE.R2, FOE.R3, OUP.R1, OUP.R2, OUP.R3, TAV.R1, TAV.R2, TAV.R3, ULE.R1, ULE.R2, ULE.R3, ULE.R4, TPD.R1, TPD.R2, TPD.R3, VTS.R1, VTS.R2, VTS.R3 |

## 3. Test cases (one per DMN rule)

### Promotion Customer Group Eligibility (CGE)

#### TC-SP-01 CGE.R1 - Promotion Customer Group Eligibility, rule 1

**DMN rule**

Promotion Customer Group Eligibility, R1

**Database**

TP-A = tp_rep_00.db

**Input (precondition)**

Promotion 4000001 has a Customer Group rule. Promotion link 2 has no order, so no customer.

**Context data**

Promotion 4000001 published with code bridge4000001 and a 10% action; storefront product 50.00 USD; a guest cart (no customer).

**Entry point (steps)**

1. Open the storefront in a new browser session (not signed in).

2. Open the storefront product page /us/en/products/at-product-50-00-fe00 (50.00 USD) and click Add to Cart.

3. In the cart drawer click Checkout.

4. In "Gift card or discount code" enter bridge4000001 and click Apply.

5. Read the discount code area and the order summary.

**Expected result**

No discount: the promotion is only for customers in a customer group, and a guest has no customer. The summary has no Discount line; total stays \$50.00.

**Actual result**

No Discount line; total \$50.00.

#### TC-SP-02 CGE.R2 - Promotion Customer Group Eligibility, rule 2

**DMN rule**

Promotion Customer Group Eligibility, R2

**Database**

TP-A = tp_rep_00.db

**Input (precondition)**

Order B16000007 of customer 1 is linked to promotion 4000001, whose Customer Group rule has no customer group selected.

**Context data**

 promotion 4000001 with code bridge4000001 and a 10% action; 

**Entry point (steps)**

1. Admin dashboard, Orders \> Draft Orders: search B16000007 and open order B16000007. The order has no items; the Discounts table has no rows.

2. Click Edit order \> Add product; search AT-fe00002-1_00, select it, quantity 1, click Add, then Save.

3. Reload the order page.

4. Read the Summary and the Discounts table.

**Expected result**

The linked promotion gives no discount: the Summary has no Promotions line and the Discounts table no row from promotion 4000001; total \$1.00.

**Actual result**

Summary: Subtotal \$1.00, Total \$1.00, no Promotions line; Discounts table: no rows.

### First-Order Promotion Eligibility (FOE)

#### TC-SP-03 FOE.R1 - First-Order Promotion Eligibility, rule 1

**DMN rule**

First-Order Promotion Eligibility, R1

**Database**

TP-A = tp_rep_00.db

**Input (precondition)**

Order B16000009 has no customer and no email.

**Context data**

-

**Entry point (steps)**

1. Admin dashboard, Orders \> Draft Orders: search B16000009 and open order B16000009. The Summary shows Total \$1.00; no discount code.

2. Discounts & Credit \> Discount code \> Apply: enter fe-first-order-00 and click Apply.

3. Read the Discount code block, the Discounts table and the Summary.

**Expected result**

No first-order discount (no customer to check): Spree keeps the code as "applies once the order qualifies" with no amount; no discount row; total stays \$1.00.

**Actual result**

Discount code block: "fe-first-order-00 - applies once the order qualifies"; no discount row; total \$1.00.

#### TC-SP-04 FOE.R2 - First-Order Promotion Eligibility, rule 2

**DMN rule**

First-Order Promotion Eligibility, R2

**Database**

TP-A = tp_rep_00.db

**Input (precondition)**

Order B16000005 of customer 8000001, completed on day 1. The customer has no other completed order. The order also carries database discount row 10 (an adjustment of -\$1.00).

**Context data**

- 

**Entry point (steps)**

1. Admin dashboard, Orders \> Draft Orders: search B16000005 and open order B16000005. The Summary shows Subtotal \$1.00, Adjustments -\$1.00, Total \$0.00.

2. Discounts & Credit \> Discount code \> Apply: enter fe-first-order-00 and click Apply.

3. Read the Discount code block, the Discounts table and the Summary.

**Expected result**

First-order discount: a Discounts row with code fe-first-order-00 of -\$0.10 (10% of \$1.00); the total falls by \$0.10.

**Actual result**

Discounts row "Promotion (Acceptance fe-first-order-00) \| fe-first-order-00 \| -\$0.10"; total -\$0.10.

#### TC-SP-05 FOE.R3 - First-Order Promotion Eligibility, rule 3

**DMN rule**

First-Order Promotion Eligibility, R3

**Database**

TP-A = tp_rep_00.db

**Input (precondition)**

Order B14000001 of customer 1, who has 12 other completed orders.

**Context data**

 code fe-first-order-00.

**Entry point (steps)**

1. Admin dashboard, Orders \> Draft Orders: search B14000001 and open order B14000001. The Summary shows Total \$1.00; no discount code.

2. Discounts & Credit \> Discount code \> Apply: enter fe-first-order-00 and click Apply.

3. Read the Discount code block, the Discounts table and the Summary.

**Expected result**

No first-order discount (not the customer's first order): Spree keeps the code as "applies once the order qualifies" with no amount; no discount row; total stays \$1.00.

**Actual result**

Discount code block: "fe-first-order-00 - applies once the order qualifies"; no discount row; total \$1.00.

### One-Use-Per-User Promotion Eligibility (OUP)

#### TC-SP-06 OUP.R1 - One-Use-Per-User Promotion Eligibility, rule 1

**DMN rule**

One-Use-Per-User Promotion Eligibility, R1

**Database**

TP-A = tp_rep_00.db

**Input (precondition)**

Order B16000018 has no customer.

**Context data**

-

**Entry point (steps)**

1. Admin dashboard, Orders \> Draft Orders: search B16000018 and open order B16000018. The Summary shows Total \$1.00; no discount code.

2. Discounts & Credit \> Discount code \> Apply: enter bridge30000005 and click Apply.

3. Read the Discount code block, the Discounts table and the Summary.

**Expected result**

No discount (no customer to check): Spree keeps the code as "applies once the order qualifies" with no amount; no discount row; total stays \$1.00.

**Actual result**

Discount code block: "bridge30000005 - applies once the order qualifies"; no discount row; total \$1.00.

#### TC-SP-07 OUP.R2 - One-Use-Per-User Promotion Eligibility, rule 2

**DMN rule**

One-Use-Per-User Promotion Eligibility, R2

**Database**

TP-A = tp_rep_00.db

**Input (precondition)**

Order B16000022 of customer 5000001, completed on day 1. The customer has not used promotion 30000005 before.

**Context data**

currentdate

**Entry point (steps)**

1. Admin dashboard, Orders \> Draft Orders: search B16000022 and open order B16000022. The Summary shows Total \$1.00; no discount code.

2. Discounts & Credit \> Discount code \> Apply: enter bridge30000005 and click Apply.

3. Read the Discount code block, the Discounts table and the Summary.

**Expected result**

Discount: a Discounts row with code bridge30000005 of -\$0.10 (10% of \$1.00); total \$0.90.

**Actual result**

Discounts row "Promotion (BRIDGE promotion 30000005) \| bridge30000005 \| -\$0.10"; total \$0.90.

#### TC-SP-08 OUP.R3 - One-Use-Per-User Promotion Eligibility, rule 3

**DMN rule**

One-Use-Per-User Promotion Eligibility, R3

**Database**

TP-A = tp_rep_00.db

**Input (precondition)**

Order B16000001 of customer 1. Customer 1 already used promotion 30000005 on six completed orders (discount rows 1-6 on orders 14000002, 14000003, 14000004, 16000002, 16000003, 16000004).

**Context data**

-

**Entry point (steps)**

1. Admin dashboard, Orders \> Draft Orders: search B16000001 and open order B16000001. The Summary shows Total \$1.00; no discount code.

2. Discounts & Credit \> Discount code \> Apply: enter bridge30000005 and click Apply.

3. Read the Discount code block, the Discounts table and the Summary.

**Expected result**

No discount (the customer already used this promotion): Spree keeps the code as "applies once the order qualifies" with no amount; no discount row; total stays \$1.00.

**Actual result**

Discount code block: "bridge30000005 - applies once the order qualifies"; no discount row; total \$1.00.

### Promotion Temporal Availability (TAV)

#### TC-SP-09 TAV.R1 - Promotion Temporal Availability, rule 1

**DMN rule**

Promotion Temporal Availability, R1

**Database**

TP-A = tp_rep_00.db

**Input (precondition)**

Promotion 30000002 starts on day 16777216 (loaded about 46,000 years after the test day); no end date.

**Context data**

-

**Entry point (steps)**

1. Open the storefront in a new browser session (not signed in).

2. Open the storefront product page /us/en/products/at-product-50-00-fe00 (50.00 USD) and click Add to Cart.

3. In the cart drawer click Checkout.

4. In "Gift card or discount code" enter bridge30000002 and click Apply.

5. Read the discount code area and the order summary.

**Expected result**

Spree refuses the code because the promotion has not started: no discount; total stays \$50.00.

**Actual result**

Code refused with the message "The coupon code is expired" (wording: see observation O1); total \$50.00.

#### TC-SP-10 TAV.R2 - Promotion Temporal Availability, rule 2

**DMN rule**

Promotion Temporal Availability, R2

**Database**

TP-A = tp_rep_00.db

**Input (precondition)**

Promotion 30000003 started and ended on day 1 (99 days before the test day).

**Context data**

 storefront product 50.00 USD.

**Entry point (steps)**

1. Open the storefront in a new browser session (not signed in).

2. Open the storefront product page /us/en/products/at-product-50-00-fe00 (50.00 USD) and click Add to Cart.

3. In the cart drawer click Checkout.

4. In "Gift card or discount code" enter bridge30000003 and click Apply.

5. Read the discount code area and the order summary.

**Expected result**

Spree refuses the code because the promotion has expired: message that the code is expired; no discount; total stays \$50.00.

**Actual result**

Code refused with the message "The coupon code is expired"; total \$50.00.

#### TC-SP-11 TAV.R3 - Promotion Temporal Availability, rule 3

**DMN rule**

Promotion Temporal Availability, R3

**Database**

TP-A = tp_rep_00.db

**Input (precondition)**

Promotion 1000001 has no start date and no end date.

**Context data**

Promotion 1000001 published with code 

**Entry point (steps)**

1. Open the storefront in a new browser session (not signed in).

2. Open the storefront product page /us/en/products/at-product-50-00-fe00 (50.00 USD) and click Add to Cart.

3. In the cart drawer click Checkout.

4. In "Gift card or discount code" enter bridge1000001 and click Apply.

5. Read the discount code area and the order summary.

**Expected result**

The promotion is active: the code applies, Discount -\$5.00 (10% of \$50.00); total \$45.00.

**Actual result**

Code chip "bridge1000001 -\$5.00"; Discount -\$5.00; total \$45.00.

### Promotion Usage Limit Exceeded (ULE)

#### TC-SP-12 ULE.R1 - Promotion Usage Limit Exceeded, rule 1

**DMN rule**

Promotion Usage Limit Exceeded, R1

**Database**

TP-A = tp_rep_00.db

**Input (precondition)**

Promotion 1000001 has no usage limit.

**Context data**

 storefront product .

**Entry point (steps)**

1. Open the storefront in a new browser session (not signed in).

2. Open the storefront product page /us/en/products/at-product-50-00-fe00 (50.00 USD) and click Add to Cart.

3. In the cart drawer click Checkout.

4. In "Gift card or discount code" enter bridge1000001 and click Apply.

5. Read the discount code area and the order summary.

**Expected result**

No limit to exceed: the code applies, Discount -\$5.00; total \$45.00.

**Actual result**

Code chip "bridge1000001 -\$5.00"; Discount -\$5.00; total \$45.00.

#### TC-SP-13 ULE.R2 - Promotion Usage Limit Exceeded, rule 2

**DMN rule**

Promotion Usage Limit Exceeded, R2

**Database**

TP-A = tp_rep_00.db

**Input (precondition)**

Promotion 30000006 has usage limit 0.

**Context data**

-.

**Entry point (steps)**

1. Open the storefront in a new browser session (not signed in).

2. Open the storefront product page /us/en/products/at-product-50-00-fe00 (50.00 USD) and click Add to Cart.

3. In the cart drawer click Checkout.

4. In "Gift card or discount code" enter bridge30000006 and click Apply.

5. Read the discount code area and the order summary.

**Expected result**

A limit of 0 is not exceeded: the code applies, Discount -\$5.00; total \$45.00.

**Actual result**

Code chip "bridge30000006 -\$5.00"; Discount -\$5.00; total \$45.00.

#### TC-SP-14 ULE.R3 - Promotion Usage Limit Exceeded, rule 3

**DMN rule**

Promotion Usage Limit Exceeded, R3

**Database**

TP-A = tp_rep_00.db

**Input (precondition)**

Promotion 28000001 has usage limit 1 and was already redeemed on three completed orders (discount rows 7-9 on orders 16000010, 16000011, 16000012).

**Context data**

Promotion 28000001 published with code bridge28000001 and a 10% action.

**Entry point (steps)**

1. Open the storefront in a new browser session (not signed in).

2. Open the storefront product page /us/en/products/at-product-50-00-fe00 (50.00 USD) and click Add to Cart.

3. In the cart drawer click Checkout.

4. In "Gift card or discount code" enter bridge28000001 and click Apply.

5. Read the discount code area and the order summary.

**Expected result**

The usage limit is reached: Spree refuses the code with a usage-limit message; no discount; total stays \$50.00.

**Actual result**

Code refused with the message "Coupon code usage limit exceeded"; total \$50.00.

#### TC-SP-15 ULE.R4 - Promotion Usage Limit Exceeded, rule 4

**DMN rule**

Promotion Usage Limit Exceeded, R4

**Database**

TP-A = tp_rep_00.db

**Input (precondition)**

Promotion 30000001 has usage limit 1 and no redemptions.

**Context data**

-
**Entry point (steps)**

1. Open the storefront in a new browser session (not signed in).

2. Open the storefront product page /us/en/products/at-product-50-00-fe00 (50.00 USD) and click Add to Cart.

3. In the cart drawer click Checkout.

4. In "Gift card or discount code" enter bridge30000001 and click Apply.

5. Read the discount code area and the order summary.

**Expected result**

The limit is not reached: the code applies, Discount -\$5.00; total \$45.00.

**Actual result**

Code chip "bridge30000001 -\$5.00"; Discount -\$5.00; total \$45.00.

### Promotion Tiered Percent Discount Selection (TPD)

#### TC-SP-16 TPD.R1 - Promotion Tiered Percent Discount Selection, rule 1

**DMN rule**

Promotion Tiered Percent Discount Selection, R1

**Database**

TP-A = tp_rep_00.db

**Input (precondition)**

Order B16000019, item total 512.00.

**Context data**

-

**Entry point (steps)**

1. Admin dashboard, Orders \> Draft Orders: search B16000019 and open order B16000019. The Summary shows Total \$512.00.

2. Discounts & Credit \> Discount code \> Apply: enter fe-tiered-00 and click Apply.

3. Read the Discount code block, the Discounts table and the Summary.

**Expected result**

20% discount: a Discounts row with code fe-tiered-00 of -\$102.40; total \$409.60.

**Actual result**

Discounts row "Promotion (Acceptance fe-tiered-00) \| fe-tiered-00 \| -\$102.40"; total \$409.60.

#### TC-SP-17 TPD.R2 - Promotion Tiered Percent Discount Selection, rule 2

**DMN rule**

Promotion Tiered Percent Discount Selection, R2

**Database**

TP-A = tp_rep_00.db

**Input (precondition)**

Order B16000020, item total 256.00.

**Context data**

-

**Entry point (steps)**

1. Admin dashboard, Orders \> Draft Orders: search B16000020 and open order B16000020. The Summary shows Total \$256.00.

2. Discounts & Credit \> Discount code \> Apply: enter fe-tiered-00 and click Apply.

3. Read the Discount code block, the Discounts table and the Summary.

**Expected result**

10% discount: a Discounts row with code fe-tiered-00 of -\$25.60; total \$230.40.

**Actual result**

Discounts row "Promotion (Acceptance fe-tiered-00) \| fe-tiered-00 \| -\$25.60"; total \$230.40.

#### TC-SP-18 TPD.R3 - Promotion Tiered Percent Discount Selection, rule 3

**DMN rule**

Promotion Tiered Percent Discount Selection, R3

**Database**

TP-A = tp_rep_00.db

**Input (precondition)**

Order B16000008, item total 1.00.

**Context data**

-

**Entry point (steps)**

1. Admin dashboard, Orders \> Draft Orders: search B16000008 and open order B16000008. The Summary shows Total \$1.00.

2. Discounts & Credit \> Discount code \> Apply: enter fe-tiered-00 and click Apply.

3. Read the Discount code block, the Discounts table and the Summary.

**Expected result**

Base discount 5%: a Discounts row with code fe-tiered-00 of -\$0.05; total \$0.95.

**Actual result**

Discounts row "Promotion (Acceptance fe-tiered-00) \| fe-tiered-00 \| -\$0.05"; total \$0.95.

### Price List Volume Adjustment Tier Selection (VTS)

#### TC-SP-19 VTS.R1 - Price List Volume Adjustment Tier Selection, rule 1

**DMN rule**

Price List Volume Adjustment Tier Selection, R1

**Database**

TP-A = tp_rep_00.db

**Input (precondition)**

Line item 1, quantity 128.

**Context data**

-

**Entry point (steps)**

1. Admin dashboard, Orders \> Draft Orders: search R1001 and open order R1001. Fulfillments shows the item at \$1.00 x 128.

2. Click Edit order; on the item click "Reset to catalog price"; click Save.

3. Read the item line in Fulfillments (unit price x quantity).

**Expected result**

Tier 100+ applies: unit price \$8.00 (10.00 - 20%); the line reads \$8.00 x 128.

**Actual result**

Item line "\$8.00 x 128".

#### TC-SP-20 VTS.R2 - Price List Volume Adjustment Tier Selection, rule 2

**DMN rule**

Price List Volume Adjustment Tier Selection, R2

**Database**

TP-A = tp_rep_00.db

**Input (precondition)**

Line item 2, quantity 64.

**Context data**

-

**Entry point (steps)**

1. Admin dashboard, Orders \> Draft Orders: search R1002 and open order R1002. Fulfillments shows the item at \$1.00 x 64.

2. Click Edit order; on the item click "Reset to catalog price"; click Save.

3. Read the item line in Fulfillments (unit price x quantity).

**Expected result**

Tier 50+ applies: unit price \$9.00 (10.00 - 10%); the line reads \$9.00 x 64.

**Actual result**

Item line "\$9.00 x 64".

#### TC-SP-21 VTS.R3 - Price List Volume Adjustment Tier Selection, rule 3

**DMN rule**

Price List Volume Adjustment Tier Selection, R3

**Database**

TP-A = tp_rep_00.db

**Input (precondition)**

Line item 3, quantity 1.

**Context data**

-

**Entry point (steps)**

1. Admin dashboard, Orders \> Draft Orders: search R1003 and open order R1003. Fulfillments shows the item at \$1.00 x 1.

2. Click Edit order; on the item click "Reset to catalog price"; click Save.

3. Read the item line in Fulfillments (unit price x quantity).

**Expected result**

No tier applies: the price list's base -5%, unit price \$9.50; the line reads \$9.50 x 1.

**Actual result**

Item line "\$9.50 x 1".

## 4. Results

| **Test case** | **Rule** | **Database** | **Spree result** | **Status** |
|---------------|----------|--------------|------------------|------------|
| TC-SP-01      | CGE.R1   | TP-A         | same as expected | PASS       |
| TC-SP-02      | CGE.R2   | TP-A         | same as expected | PASS       |
| TC-SP-03      | FOE.R1   | TP-A         | same as expected | PASS       |
| TC-SP-04      | FOE.R2   | TP-A         | same as expected | PASS       |
| TC-SP-05      | FOE.R3   | TP-A         | same as expected | PASS       |
| TC-SP-06      | OUP.R1   | TP-A         | same as expected | PASS       |
| TC-SP-07      | OUP.R2   | TP-A         | same as expected | PASS       |
| TC-SP-08      | OUP.R3   | TP-A         | same as expected | PASS       |
| TC-SP-09      | TAV.R1   | TP-A         | same as expected | PASS       |
| TC-SP-10      | TAV.R2   | TP-A         | same as expected | PASS       |
| TC-SP-11      | TAV.R3   | TP-A         | same as expected | PASS       |
| TC-SP-12      | ULE.R1   | TP-A         | same as expected | PASS       |
| TC-SP-13      | ULE.R2   | TP-A         | same as expected | PASS       |
| TC-SP-14      | ULE.R3   | TP-A         | same as expected | PASS       |
| TC-SP-15      | ULE.R4   | TP-A         | same as expected | PASS       |
| TC-SP-16      | TPD.R1   | TP-A         | same as expected | PASS       |
| TC-SP-17      | TPD.R2   | TP-A         | same as expected | PASS       |
| TC-SP-18      | TPD.R3   | TP-A         | same as expected | PASS       |
| TC-SP-19      | VTS.R1   | TP-A         | same as expected | PASS       |
| TC-SP-20      | VTS.R2   | TP-A         | same as expected | PASS       |
| TC-SP-21      | VTS.R3   | TP-A         | same as expected | PASS       |

| **Count**              | **Number** |
|------------------------|------------|
| DMN rules (test cases) | 21         |
| Test cases executed    | 21         |
| Passed                 | 21         |
| Failed                 | 0          |
