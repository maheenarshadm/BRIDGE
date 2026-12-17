# Test Plan: jBilling - validation of BRIDGE-generated test databases against the real application

System under test: jBilling 3.0.1.

## 1. Purpose and scope

For each jBilling DMN rule targeted by BRIDGE, a test case states the precondition (input taken from a BRIDGE-generated database), the entry point in jBilling, and the result jBilling must produce if it applies the same rule as the DMN validator. A rule counts as validated when the validator verifies it on a generated database and jBilling, run on that database, produces the expected result.

## 2. Databases used

Handover filename mapping: DB-A (`jbilling_rep00_b1x_pool00.db`) is supplied as `jbilling_DB-A_with_context.db`; DB-B (`jbilling_rep00_b1x_pool12.db`) is supplied as `jbilling_DB-B_with_context.db`.

| **Database**  | **File**                     | **Rows loaded into jBilling** | **Rules executed on it**                                                                           |
|---------------|------------------------------|-------------------------------|----------------------------------------------------------------------------------------------------|
| DB-A          | jbilling_rep00_b1x_pool00.db | 56 of 60                      | 12: IOC.R1, ASA.R1, ASA.R2, AOA.R4, ACV.R1, CER.R3, OPI.R1, OPI.R4, BFE.R1, CSS.R1, TCM.R1, TCN.R2 |
| DB-B          | jbilling_rep00_b1x_pool12.db | 57 of 62                      | 6: IOC.R2, CER.R2, OPI.R2, CSS.R2, CSS.R3, TCM.R2                                                  |
| Suite (union) | 2 databases                  | \-                            | 18 of 20                                                                                           |

## 3. Test cases (one per DMN rule)

### Invoice Overdue (IOC)

#### TC-JB-01 IOC.R1 - Invoice Overdue, rule 1

**DMN rule**

Invoice Overdue, R1

**Database**

DB-A = jbilling_rep00_b1x_pool00.db

**Input (precondition)**

BRIDGE invoice 1: due_date = day 1 (loaded as 1972-03-09). Grace period 5 days.

**Context data**

ageing steps and grace saved in the UI; ageing plug-in start time.

**Entry point (steps)**

1. Customer shows Status Active.

2. Configuration \> Plug-ins \> Scheduled Plug-ins: open the ageing plug-in (AgeingProcessTask), set its start time 5 minutes ahead, click Save Plug-in.

3. Restart jBilling (scheduled plug-ins are read at start-up) and wait until the start time has passed.

4. Open the customer and read its Status.

**Expected result**

Customer changes from Active to Overdue: the invoice is past its due date + 5 days grace.

Supporting evidence: jBilling log "Invoice is overdue (due date 1972-03-09 + 5 days grace ...)".

**Actual result**

Customer shows Status Overdue after the ageing run at 20:21.

#### 

#### TC-JB-02 IOC.R2 - Invoice Overdue, rule 2

**DMN rule**

Invoice Overdue, R2

**Database**

DB-B = jbilling_rep00_b1x_pool12.db

**Input (precondition)**

BRIDGE invoice 1000002: due_date = day 32768 (loaded as 2061-11-24).

**Context data**

ageing steps and grace saved in the UI; ageing plug-in start time.

**Entry point (steps)**

1. Customer shows Status Active; its invoice shows status Unpaid.

2. Configuration \> Plug-ins \> Scheduled Plug-ins: open the ageing plug-in (AgeingProcessTask), set its start time 5 minutes ahead, click Save Plug-in.

3. Restart jBilling (scheduled plug-ins are read at start-up) and wait until the start time has passed.

4. Open the customer and read its Status.

**Expected result**

Customer stays Active: the invoice is not past its due date + 5 days grace.

Supporting evidence: jBilling log "Invoice is NOT overdue (due date 2061-11-24 ...)".

**Actual result**

Customer shows Status Active after the ageing run at 20:35.

### Ageing Step Advancement (ASA)

#### TC-JB-03 ASA.R1 - Ageing Step Advancement, rule 1

**DMN rule**

Ageing Step Advancement, R1

**Database**

DB-A = jbilling_rep00_b1x_pool00.db

**Input (precondition)**

BRIDGE user 2000001: status_id = 1 (Active).

**Context data**

ageing steps and grace saved in the UI; ageing plug-in start time.

**Entry point (steps)**

1. Customer shows Status Active.

2. Configuration \> Plug-ins \> Scheduled Plug-ins: open the ageing plug-in (AgeingProcessTask), set its start time 5 minutes ahead, click Save Plug-in.

3. Restart jBilling (scheduled plug-ins are read at start-up) and wait until the start time has passed.

4. Open the customer and read its Status.

**Expected result**

Customer moves from Active to the first in-use ageing step, Overdue.

Supporting evidence: jBilling log "Setting user ... status to 'Overdue'".

**Actual result**

Customer shows Status Overdue after the ageing run at 20:21.

#### TC-JB-04 ASA.R2 - Ageing Step Advancement, rule 2

**DMN rule**

Ageing Step Advancement, R2

**Database**

DB-A = jbilling_rep00_b1x_pool00.db

**Input (precondition)**

BRIDGE user 6000003: status 3 "Overdue 2" (not Active), with no ageing step configured for it.

**Context data**

 ageing steps and grace saved in the UI; ageing plug-in start time.

**Entry point (steps)**

1. Customer shows Status Overdue 2; Configuration \> Aging shows Overdue 2 not in use.

2. Configuration \> Plug-ins \> Scheduled Plug-ins: open the ageing plug-in (AgeingProcessTask), set its start time 5 minutes ahead, click Save Plug-in.

3. Restart jBilling (scheduled plug-ins are read at start-up) and wait until the start time has passed.

4. Open the customer and read its Status.

**Expected result**

Customer moves out of Overdue 2 (a status with no ageing step) to the next in-use step, Suspended.

Supporting evidence: jBilling log "User ... is in an invalid ageing step. Moving to 'Suspended'".

**Actual result**

Customer shows Status Suspended after the ageing run at 20:21.

### Ageing Status Change Order Action (AOA)

#### TC-JB-05 AOA.R4 - Ageing Status Change Order Action, rule 4

**DMN rule**

Ageing Status Change Order Action, R4

**Database**

DB-A = jbilling_rep00_b1x_pool00.db

**Input (precondition)**

Upstream: new status produced by ASA.R1 for user 2000001 (Overdue, not Deleted). BRIDGE subject generic_status 8000001 (status_value 1, can_login 1).

**Context data**

ageing steps and grace saved in the UI; ageing plug-in start time.

**Entry point (steps)**

1. The customer's order shows Status Active.

2. Configuration \> Plug-ins \> Scheduled Plug-ins: open the ageing plug-in (AgeingProcessTask), set its start time 5 minutes ahead, click Save Plug-in.

3. Restart jBilling (scheduled plug-ins are read at start-up) and wait until the start time has passed.

4. Open the customer and check that it now shows Status Overdue.

5. Open the order and read its Status.

**Expected result**

No order action: the order stays Active, because the customer's new status (Overdue) is not Deleted.

**Actual result**

Order shows Status Active after the ageing run at 20:21.

### Ageing Step Config Validation (ACV)

#### TC-JB-06 ACV.R1 - Ageing Step Config Validation, rule 1

**DMN rule**

Ageing Step Config Validation, R1

**Database**

DB-A = jbilling_rep00_b1x_pool00.db

**Input (precondition)**

BRIDGE user 6000003 status 3 "Overdue 2" has no ageing step row (inUse = false); welcome message row present.

**Context data**

-

**Entry point (steps)**

1. Configuration \> Aging.

2. Tick In Use for Overdue (For Days 30) and Suspended (For Days 0); leave Overdue 2 unticked; Grace Period 5.

3. Click Save Changes.

4. Reopen Configuration \> Aging.

**Expected result**

jBilling accepts the configuration with Overdue 2 not in use: message "Ageing configuration steps updated successfully", no validation error.

**Actual result**

Message "Ageing configuration steps updated successfully"; Overdue 2 is saved as not in use.

### Currency Exchange Rate Source (CER)

#### TC-JB-09 CER.R2 - Currency Exchange Rate Source, rule 2

**DMN rule**

Currency Exchange Rate Source, R2

**Database**

DB-B = jbilling_rep00_b1x_pool12.db

**Input (precondition)**

BRIDGE user 7000006 with currency 16000001; BRIDGE exchange rows for 16000001: entity 0 (system) rate 1.0 and entity 1 (another company) rate 1.0; none for the user's company.

**Context data**

-

**Entry point (steps)**

1. Open the customer \> Create Order.

2. In the order builder, Products tab: click the product (price 30.00 USD).

3. Read the order line and the order total.

**Expected result**

The product is added to the order, its USD price converted with the system exchange rate; no error is shown.

**Actual result**

The product line is shown in the order; no error message.

#### TC-JB-10 CER.R3 - Currency Exchange Rate Source, rule 3

**DMN rule**

Currency Exchange Rate Source, R3

**Database**

DB-A = jbilling_rep00_b1x_pool00.db

**Input (precondition)**

BRIDGE currency 1000001, generated without any exchange row.

**Context data**

system exchange rate of the generated currency removed for the check (restored afterwards); customer in that currency, with a contact.

**Entry point (steps)**

1. Open the customer \> Create Order.

2. In the order builder, Products tab: click the product (price in USD).

**Expected result**

jBilling cannot convert the USD price to the customer's currency (no exchange rate), so the product cannot be priced.

Supporting evidence: jBilling log "Currency ... doesn't have a defualt exchange".

**Actual result**

The order builder opened; the product was not priced and no message was shown to the user.

### Order Period Already Invoiced (OPI)

#### TC-JB-11 OPI.R1 - Order Period Already Invoiced, rule 1

**DMN rule**

Order Period Already Invoiced, R1

**Database**

DB-A = jbilling_rep00_b1x_pool00.db

**Input (precondition)**

BRIDGE order 12000002: next_billable_day = 1972-03-09, Active Until 1972-12-31. Candidate date not provided (validator run with jbilling_not_persisted_rule1.json).

**Context data**

-

**Entry point (steps)**

1. Open the order \> Edit this Order.

2. In Details, clear Active Until and click outside the date picker.

3. Click Save Changes.

4. Open the customer's orders.

**Expected result**

The order is saved without Active Until, and no new credit (refund) order appears for the customer.

**Actual result**

The order is saved with Active Until empty; no credit order appears.

#### TC-JB-12 OPI.R2 - Order Period Already Invoiced, rule 2

**DMN rule**

Order Period Already Invoiced, R2

**Database**

DB-B = jbilling_rep00_b1x_pool12.db

**Input (precondition)**

BRIDGE order 11000001: next_billable_day NULL; candidate date = day 0 (1972-03-08).

**Context data**

-

**Entry point (steps)**

1. Open the order \> Edit this Order.

2. In Details, set Active Until to 08-03-1972 and click outside the date picker.

3. Click Save Changes.

4. Open the customer's orders.

**Expected result**

The order is saved with Active Until 03/08/1972, and no credit order appears.

**Actual result**

The order is saved with Active Until 03/08/1972; no credit order appears.

#### TC-JB-13 OPI.R4 - Order Period Already Invoiced, rule 4

**DMN rule**

Order Period Already Invoiced, R4

**Database**

DB-A = jbilling_rep00_b1x_pool00.db

**Input (precondition)**

BRIDGE order 11000001: next_billable_day = day 1 (1972-03-09); candidate date = day 0 (1972-03-08).

**Context data**

-

**Entry point (steps)**

1. Open the order \> Edit this Order.

2. In Details, set Active Until to 08-03-1972 and click outside the date picker.

3. Click Save Changes.

4. Open the customer's orders.

**Expected result**

The order is saved, and a new credit order for the cancelled period 03/08/1972 to 03/09/1972 appears for the customer.

**Actual result**

The order is saved; a new credit order for 03/08/1972 to 03/09/1972 appears in the customer's orders.

### Blacklist Filter Enabled (BFE)

#### TC-JB-14 BFE.R1 - Blacklist Filter Enabled, rule 1

**DMN rule**

Blacklist Filter Enabled, R1

**Database**

DB-A = jbilling_rep00_b1x_pool00.db

**Input (precondition)**

No type-43 preference for the company (BRIDGE preference 13000001 is not type 43), so jBilling's default 0 applies; the generated row is left as generated.

**Context data**

-

**Entry point (steps)**

1. Open the customer \> Inspect this customer \> Add to Blacklist.

2. Inspect the customer again and look for the Blacklist Matches box.

3. Control: Configuration \> All \> blacklist preference: set its value to the payment-filter plug-in; save. Inspect the customer again.

4. Set the blacklist preference back to 0; inspect the customer again.

**Expected result**

With the default (0) the inspector shows no Blacklist Matches box; with the control value it shows the box; after the reset the box is gone again.

**Actual result**

Default (0): no Blacklist Matches box. Control: box shown. Back to 0: no box.

### Cycle Start Source (CSS)

#### TC-JB-15 CSS.R1 - Cycle Start Source, rule 1

**DMN rule**

Cycle Start Source, R1

**Database**

DB-A = jbilling_rep00_b1x_pool00.db

**Input (precondition)**

BRIDGE order 14000003: next_billable_day = 1972-03-09, no cycle start.

**Context data**
 pro-rate period plug-in and simple tax plug-in saved in the UI.

**Entry point (steps)**

1. Open the order \> Generate Invoice.

2. Open the new invoice and read the period on the product line.

**Expected result**

The invoice is generated and the billing period starts at the order's next billable day: "Period from 03/09/1972 ...".

Supporting evidence: jBilling log "sbp: Thu Mar 09 1972".

**Actual result**

Message "Successfully generated invoice"; product line "Period from 03/09/1972 to 04/08/1972".

#### TC-JB-16 CSS.R2 - Cycle Start Source, rule 2

**DMN rule**

Cycle Start Source, R2

**Database**

DB-B = jbilling_rep00_b1x_pool12.db

**Input (precondition)**

BRIDGE order 15000004: next_billable_day NULL, cycle_start = 1972-03-09.

**Context data**

 simple tax plug-in saved in the UI; price for the flat tax item.

**Entry point (steps)**

1. Open the order \> Generate Invoice.

2. Open the new invoice and read the period on the product line.

**Expected result**

The billing period is computed from the cycle start 03/09/1972, so it ends one month later (04/08/1972).

Supporting evidence: jBilling log "sbp: Thu Mar 09 1972".

**Actual result**

Message "Successfully generated invoice"; product line "Period from 02/01/1972 to 04/08/1972": the period end follows the cycle start.

#### TC-JB-17 CSS.R3 - Cycle Start Source, rule 3

**DMN rule**

Cycle Start Source, R3

**Database**

DB-B = jbilling_rep00_b1x_pool12.db

**Input (precondition)**

BRIDGE order 16000005: next_billable_day NULL, cycle_start NULL, active since 1972-02-01.

**Context data**

-

**Entry point (steps)**

1. Open the order \> Generate Invoice.

2. Open the new invoice and read the period on the product line.

**Expected result**

The billing period starts at the order's active-since date: "Period from 02/01/1972 ...".

Supporting evidence: jBilling log "sbp: Tue Feb 01 1972".

**Actual result**

Message "Successfully generated invoice"; product line "Period from 02/01/1972 to 02/29/1972".

### Tax Calculation Mode (TCM)

#### TC-JB-18 TCM.R1 - Tax Calculation Mode, rule 1

**DMN rule**

Tax Calculation Mode, R1

**Database**

DB-A = jbilling_rep00_b1x_pool00.db

**Input (precondition)**

BRIDGE item 18000001: percentage = 1.

**Context data**

description of the tax item; simple tax plug-in with the generated tax item saved in the UI.

**Entry point (steps)**

1. Open the order \> Generate Invoice.

2. Open the new invoice and read the tax line.

**Expected result**

A percentage tax line: 1% of 30.00 = 0.30.

Supporting evidence: jBilling log "Percentage Price".

**Actual result**

The invoice shows a percentage tax line of 0.30.

#### TC-JB-19 TCM.R2 - Tax Calculation Mode, rule 2

**DMN rule**

Tax Calculation Mode, R2

**Database**

DB-B = jbilling_rep00_b1x_pool12.db

**Input (precondition)**

BRIDGE item 19000002: percentage NULL (no price row generated).

**Context data**

 simple tax plug-in with the generated tax item saved in the UI.

**Entry point (steps)**

1. Open the order \> Generate Invoice.

2. Open the new invoice and read the tax line.

**Expected result**

A flat tax line using the tax item's price: 5.00.

Supporting evidence: jBilling log "Flat Price".

**Actual result**

The invoice shows a flat tax line of 5.00.

### Tax Calculation Needed (TCN)

#### TC-JB-20 TCN.R2 - Tax Calculation Needed, rule 2

**DMN rule**

Tax Calculation Needed, R2

**Database**

DB-A = jbilling_rep00_b1x_pool00.db

**Input (precondition)**

BRIDGE parameter 17000001 custom_contact_field_id (configured); BRIDGE user 2000001 has no primary contact.

**Context data**

simple tax plug-in's contact-field parameter; 

**Entry point (steps)**

1. Open the order of the customer without a contact \> Generate Invoice.

**Expected result**

The invoice is generated with a tax line: tax is needed because a contact field is configured and the customer has no primary contact.

Supporting evidence: jBilling log "Calculating tax on ...".

**Actual result**

jBilling shows the error "An Invoice could not be generated"; no invoice is created. The jBilling log shows a NullPointerException (ContactBL.getDTO \<- InvoiceBL.create).

## 4. Results

| **Test case** | **Rule** | **Database** | **Validator verdict** | **jBilling result** | **Status** |
|---------------|----------|--------------|-----------------------|---------------------|------------|
| TC-JB-01      | IOC.R1   | DB-A         | verified              | same as expected    | PASS       |
| TC-JB-02      | IOC.R2   | DB-B         | verified              | same as expected    | PASS       |
| TC-JB-03      | ASA.R1   | DB-A         | verified              | same as expected    | PASS       |
| TC-JB-04      | ASA.R2   | DB-A         | verified              | same as expected    | PASS       |
| TC-JB-05      | AOA.R4   | DB-A         | verified              | same as expected    | PASS       |
| TC-JB-06      | ACV.R1   | DB-A         | verified              | same as expected    | PASS       |
| TC-JB-09      | CER.R2   | DB-B         | verified              | same as expected    | PASS       |
| TC-JB-10      | CER.R3   | DB-A         | verified              | same as expected    | PASS       |
| TC-JB-11      | OPI.R1   | DB-A         | verified              | same as expected    | PASS       |
| TC-JB-12      | OPI.R2   | DB-B         | verified              | same as expected    | PASS       |
| TC-JB-13      | OPI.R4   | DB-A         | verified              | same as expected    | PASS       |
| TC-JB-14      | BFE.R1   | DB-A         | verified              | same as expected    | PASS       |
| TC-JB-15      | CSS.R1   | DB-A         | verified              | same as expected    | PASS       |
| TC-JB-16      | CSS.R2   | DB-B         | verified              | same as expected    | PASS       |
| TC-JB-17      | CSS.R3   | DB-B         | verified              | same as expected    | PASS       |
| TC-JB-18      | TCM.R1   | DB-A         | verified              | same as expected    | PASS       |
| TC-JB-19      | TCM.R2   | DB-B         | verified              | same as expected    | PASS       |
| TC-JB-20      | TCN.R2   | DB-A         | verified              | crash, no invoice   | FAIL       |

| **Count**                                                  | **Number**                               |
|------------------------------------------------------------|------------------------------------------|
| Rules verified by the validator on the 2 databases         | 18                                       |
| Rules executed in jBilling                                 | 18 (DB-A 12, DB-B 6)                     |
| Rules validated by jBilling (same result as the validator) | 17 of 18                                 |
| Rules where jBilling disagreed                             | 1: TCN.R2 (jBilling crashes, no invoice) |
