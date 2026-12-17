# Test Plan: OpenMRS - validation of BRIDGE-generated test databases against the real application (UI)

System under test: OpenMRS Platform 3.0.0-SNAPSHOT (openmrs-core, commit 24946d8, the last commit before the rule-mining date) with its legacy web front end (openmrs-module-legacyui, built from commit d398cbd), on Tomcat 11.0.7 and MariaDB 10.11.20, used through Microsoft Edge (Playwright).

## 1. Purpose and scope

For each OpenMRS DMN rule compiled by BRIDGE, a test case states the precondition (input taken from a BRIDGE-generated database), the relevant OpenMRS screens, and the result OpenMRS must show if it applies the same rule as the DMN validator. A rule counts as validated when the validator verifies it on a generated database and OpenMRS, run on that database through its screens, shows the expected result. The four order rules (OSU.R1-R4), which have no screen in the legacy UI, are run through the OpenMRS REST API instead.

## 2. Databases used

| **Database**  | **File**                    | **Rules executed on it**                                                                                                                                                                                                                           |
|---------------|-----------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| DB-P08        | openmrs_rep00_b1x_pool08.db | 30: BDV.R1, DRC.R2, DRC.R3, PIR.R1, PIR.R2, PIR.R3, ILR.R1, IUC.R1, IUC.R3, IFV.R3, IFV.R4, PSD.R3, CLP.R1, CLP.R2, CFU.R1, CFU.R2, CSU.R1, CSU.R2, CFP.R1, CFP.R2, CPN.R4, CPN.R5, OVR.R1, OVR.R5, NPV.R1, NAR.R3, NIC.R1, NIC.R3, NIC.R5, OSU.R2 |
| DB-P09        | openmrs_rep00_b1x_pool09.db | 1: OVR.R6                                                                                                                                                                                                                                          |
| DB-P12        | openmrs_rep00_b1x_pool12.db | 2: PSD.R4, NIC.R2                                                                                                                                                                                                                                  |
| DB-P41        | openmrs_rep00_b1x_pool41.db | 4: IFV.R2, CPN.R3, OVR.R4, NIC.R4                                                                                                                                                                                                                  |
| DB-P42        | openmrs_rep00_b1x_pool42.db | 4: PSD.R1, CPN.R1, NAR.R1, OSU.R1                                                                                                                                                                                                                  |
| DB-P46        | openmrs_rep00_b1x_pool46.db | 4: DRC.R4, ILR.R2, ILR.R3, OSU.R3                                                                                                                                                                                                                  |
| DB-P49        | openmrs_rep00_b1x_pool49.db | 2: OVR.R2, OSU.R4                                                                                                                                                                                                                                  |
| DB-P52        | openmrs_rep00_b1x_pool52.db | 6: DRC.R1, DRC.R5, PSD.R2, CPN.R2, OVR.R3, NAR.R2                                                                                                                                                                                                  |
| Suite (union) | 8 databases                 | 53                                                                                                                                                                                                                                                 |

## 3. Test cases (one per DMN rule)

Test cases are numbered TC-OM-01 to TC-OM-55 in rule order and grouped by decision. The subject of each rule is the first database (in suite order) that verifies it and its first subject in the validator's trace, with the approved exceptions S1, S2, S4 and S5 (the source plan references section 8, which is not present; verify the exception record before handover). Several test cases on the same record share one Save (for example three identifier rules on one patient). Dates are given as the generated day number and the date it stands for (day 0 = 2026-12-16).

### Birthdate Validity (BDV)

#### TC-OM-01 BDV.R1 - Birthdate Validity, rule 1

**DMN rule**

Birthdate Validity, R1: Birthdate \> evaluationTime -\> birthdateValid = false, reasonCode = "birthdate.future"

**Database**

DB-P08 = openmrs_rep00_b1x_pool08.db

**Input (precondition)**

person_id=79000002. Person P79000002: birthdate the test day +1 (2026-12-17); not deceased; coded cause of death not set; non-coded cause of death not set. DMN inputs: birthdate = 1, evaluationTime = 0.

**Context data**

The person has the name "Bridge P79000002" (added so that the tester can find the person).

**Entry point (steps)**

1. \[setup\] Session for database P08: OpenMRS is stopped, the database is restored from the P08 snapshot, OpenMRS is started.

2. Open the OpenMRS login page, enter the administrator user name and password, click Log In (once per session).

3. Click Administration, then Search Index (Maintenance), then Rebuild Search Index; wait for "Completed" (once per session; the search boxes need the names of the loaded records).

4. Click Administration, then Manage Persons.

5. In "Person Name" type "Bridge P79000002", show 100 entries and wait for the results.

6. Click the row with family name P79000002 (the person page opens).

7. Click Save Person (nothing changed).

8. Read the messages at the top of the page.

**Expected result**

OpenMRS refuses to save the person and shows "Cannot be a date in the future". Reason: the birthdate is after the test day (DMN inputs: birthdate = 1, evaluationTime = 0).

**Supporting evidence:** database: the person rows are unchanged (the save is refused).

### Death Record Consistency (DRC)

#### TC-OM-02 DRC.R1 - Death Record Consistency, rule 1

**DMN rule**

Death Record Consistency, R1: Dead = false -\> deathRecordValid = true, reasonCode = "notApplicable"

**Database**

DB-P52 = openmrs_rep00_b1x_pool52.db

**Input (precondition)**

person_id=80000003. Person P80000003: birthdate none; not deceased; coded cause of death not set; non-coded cause of death not set. DMN inputs: dead = 0, causeOfDeathNonCodedSet = False, causeOfDeathSet = False.

**Context data**

Same as testcase 1

**Entry point (steps)**

1. \[setup\] Session for database P52: OpenMRS is stopped, the database is restored from the P52 snapshot, OpenMRS is started.

2. Open the OpenMRS login page, enter the administrator user name and password, click Log In (once per session).

3. Click Administration, then Search Index (Maintenance), then Rebuild Search Index; wait for "Completed" (once per session; the search boxes need the names of the loaded records).

4. Click Administration, then Manage Persons.

5. In "Person Name" type "Bridge P80000003", show 100 entries and wait for the results.

6. Click the row with family name P80000003 (the person page opens).

7. Click Save Person (nothing changed).

8. Read the messages at the top of the page.

**Expected result**

No "Either cause of death or cause of death non coded should be set. Not both.", "Cause of Death or Cause of Death (non coded) is required for people marked as deceased." message. Reason: the person is not deceased, so no cause of death is needed (DMN inputs: dead = 0, causeOfDeathNonCodedSet = False, causeOfDeathSet = False).

**Supporting evidence:** OpenMRS writes no log line for this check; the database rows of the record are recorded before and after the Save.

#### TC-OM-03 DRC.R2 - Death Record Consistency, rule 2

**DMN rule**

Death Record Consistency, R2: Dead = true AND Cause Of Death Set = true AND Cause Of Death Non Coded Set = true -\> deathRecordValid = false, reasonCode = "Person.dead.shouldHaveOnlyOneCauseOfDeathOrCauseOfDeathNonCodedSet"

**Database**

DB-P08 = openmrs_rep00_b1x_pool08.db

**Input (precondition)**

person_id=81000004. Person P81000004: birthdate none; deceased; coded cause of death set; non-coded cause of death "1". DMN inputs: dead = 1, causeOfDeathNonCodedSet = True, causeOfDeathSet = True.

**Context data**

Same as testcase 1.

**Entry point (steps)**

1. \[setup\] Session for database P08: OpenMRS is stopped, the database is restored from the P08 snapshot, OpenMRS is started.

2. Open the OpenMRS login page, enter the administrator user name and password, click Log In (once per session).

3. Click Administration, then Search Index (Maintenance), then Rebuild Search Index; wait for "Completed" (once per session; the search boxes need the names of the loaded records).

4. Click Administration, then Manage Persons.

5. In "Person Name" type "Bridge P81000004", show 100 entries and wait for the results.

6. Click the row with family name P81000004 (the person page opens).

7. Click Save Person (nothing changed).

8. Read the messages at the top of the page.

**Expected result**

OpenMRS refuses to save the person and shows "Either cause of death or cause of death non coded should be set. Not both.". Reason: the person is deceased and has both a coded and a non-coded cause of death (DMN inputs: dead = 1, causeOfDeathNonCodedSet = True, causeOfDeathSet = True).

**Supporting evidence:** database: the person rows are unchanged (the save is refused).

#### TC-OM-04 DRC.R3 - Death Record Consistency, rule 3

**DMN rule**

Death Record Consistency, R3: Dead = true AND Cause Of Death Set = false AND Cause Of Death Non Coded Set = false -\> deathRecordValid = false, reasonCode = "Person.dead.causeOfDeathAndCauseOfDeathNonCodedNull"

**Database**

DB-P08 = openmrs_rep00_b1x_pool08.db

**Input (precondition)**

person_id=80000003. Person P80000003: birthdate none; deceased; coded cause of death not set; non-coded cause of death not set. DMN inputs: dead = 1, causeOfDeathNonCodedSet = False, causeOfDeathSet = False.

**Context data**

Same as testcase 1.

**Entry point (steps)**

1. \[setup\] Session for database P08: OpenMRS is stopped, the database is restored from the P08 snapshot, OpenMRS is started.

2. Open the OpenMRS login page, enter the administrator user name and password, click Log In (once per session).

3. Click Administration, then Search Index (Maintenance), then Rebuild Search Index; wait for "Completed" (once per session; the search boxes need the names of the loaded records).

4. Click Administration, then Manage Persons.

5. In "Person Name" type "Bridge P80000003", show 100 entries and wait for the results.

6. Click the row with family name P80000003 (the person page opens).

7. Click Save Person (nothing changed).

8. Read the messages at the top of the page.

**Expected result**

OpenMRS refuses to save the person and shows "Cause of Death or Cause of Death (non coded) is required for people marked as deceased.". Reason: the person is deceased and has neither a coded nor a non-coded cause of death (DMN inputs: dead = 1, causeOfDeathNonCodedSet = False, causeOfDeathSet = False).

**Supporting evidence:** database: the person rows are unchanged (the save is refused).

#### TC-OM-05 DRC.R4 - Death Record Consistency, rule 4

**DMN rule**

Death Record Consistency, R4: Dead = true AND Cause Of Death Set = true AND Cause Of Death Non Coded Set = false -\> deathRecordValid = true, reasonCode = "codedCauseOnly"

**Database**

DB-P46 = openmrs_rep00_b1x_pool46.db

**Input (precondition)**

person_id=83000006. Person P83000006: birthdate none; deceased; coded cause of death set; non-coded cause of death not set. DMN inputs: dead = 1, causeOfDeathNonCodedSet = False, causeOfDeathSet = True.

**Context data**

same as testcase 1


**Entry point (steps)**

1. \[setup\] Session for database P46: OpenMRS is stopped, the database is restored from the P46 snapshot, OpenMRS is started.

2. Open the OpenMRS login page, enter the administrator user name and password, click Log In (once per session).

3. Click Administration, then Search Index (Maintenance), then Rebuild Search Index; wait for "Completed" (once per session; the search boxes need the names of the loaded records).

4. Click Administration, then Manage Persons.

5. In "Person Name" type "Bridge P83000006", show 100 entries and wait for the results.

6. Click the row with family name P83000006 (the person page opens).

7. Click Save Person (nothing changed).

8. Read the messages at the top of the page.

**Expected result**

No "Either cause of death or cause of death non coded should be set. Not both.", "Cause of Death or Cause of Death (non coded) is required for people marked as deceased." message. Reason: the person is deceased and has only a coded cause of death (DMN inputs: dead = 1, causeOfDeathNonCodedSet = False, causeOfDeathSet = True).

**Supporting evidence:** OpenMRS writes no log line for this check; the database rows of the record are recorded before and after the Save.

#### TC-OM-06 DRC.R5 - Death Record Consistency, rule 5

**DMN rule**

Death Record Consistency, R5: Dead = true AND Cause Of Death Set = false AND Cause Of Death Non Coded Set = true -\> deathRecordValid = true, reasonCode = "nonCodedCauseOnly"

**Database**

DB-P52 = openmrs_rep00_b1x_pool52.db

**Input (precondition)**

person_id=84000007. Person P84000007: birthdate none; deceased; coded cause of death not set; non-coded cause of death "1". DMN inputs: dead = 1, causeOfDeathNonCodedSet = True, causeOfDeathSet = False.

**Context data**

same as testcase 1
**Entry point (steps)**

1. \[setup\] Session for database P52: OpenMRS is stopped, the database is restored from the P52 snapshot, OpenMRS is started.

2. Open the OpenMRS login page, enter the administrator user name and password, click Log In (once per session).

3. Click Administration, then Search Index (Maintenance), then Rebuild Search Index; wait for "Completed" (once per session; the search boxes need the names of the loaded records).

4. Click Administration, then Manage Persons.

5. In "Person Name" type "Bridge P84000007", show 100 entries and wait for the results.

6. Click the row with family name P84000007 (the person page opens).

7. Click Save Person (nothing changed).

8. Read the messages at the top of the page.

**Expected result**

No "Either cause of death or cause of death non coded should be set. Not both.", "Cause of Death or Cause of Death (non coded) is required for people marked as deceased." message. Reason: the person is deceased and has only a non-coded cause of death (DMN inputs: dead = 1, causeOfDeathNonCodedSet = True, causeOfDeathSet = False).

**Supporting evidence:** OpenMRS writes no log line for this check; the database rows of the record are recorded before and after the Save.

**Actual result**

OpenMRS saved the person; no message of this rule was shown.

**Verdict:** PASS (decision MATCH, workflow SUCCESS).

### Preferred Identifier Requirement (PIR)

#### TC-OM-07 PIR.R1 - Preferred Identifier Requirement, rule 1

**DMN rule**

Preferred Identifier Requirement, R1: Preferred Identifier Count \>= 1 -\> preferredIdentifierValid = true, reasonCode = "preferredChosen"

**Database**

DB-P08 = openmrs_rep00_b1x_pool08.db

**Input (precondition)**

patient_identifier_id=32000001. Patient P64000001 has 3 identifier(s): "X" (type format None, location behaviour None, uniqueness None, location Unknown Location (context), preferred 1) \<- case identifier; "X" (type format None, location behaviour None, uniqueness None, location Unknown Location (context), preferred 1); "X" (type format None, location behaviour None, uniqueness None, location Unknown Location (context), preferred 1). DMN inputs: preferredIdentifierCount = 3, identifierCount = 3.

**Context data**

-

**Entry point (steps)**

1. \[setup\] Session for database P08: OpenMRS is stopped, the database is restored from the P08 snapshot, OpenMRS is started.

2. Open the OpenMRS login page, enter the administrator user name and password, click Log In (once per session).

3. Click Administration, then Search Index (Maintenance), then Rebuild Search Index; wait for "Completed" (once per session; the search boxes need the names of the loaded records).

4. Click Find/Create Patient.

5. In "Patient Identifier or Patient Name" type "Bridge P64000001", show 100 entries and wait for the results.

6. Click the row with family name P64000001 (the patient dashboard opens).

7. Open the Demographics tab and click "Edit this Patient (Short Form)".

8. Click Save (nothing changed).

9. Read the messages at the top of the page.

**Expected result**

No "Select a preferred identifier" message. Reason: the patient has preferred identifiers (DMN inputs: preferredIdentifierCount = 3, identifierCount = 3).

**Supporting evidence:** OpenMRS writes no log line for this check; the database rows of the record are recorded before and after the Save.

**Actual result**

OpenMRS saved the patient; no message of this rule was shown.

**Verdict:** PASS (decision MATCH, workflow SUCCESS).

#### TC-OM-08 PIR.R2 - Preferred Identifier Requirement, rule 2

**DMN rule**

Preferred Identifier Requirement, R2: Preferred Identifier Count = 0 AND Identifier Count = 1 -\> preferredIdentifierValid = true, reasonCode = "singleIdentifierExempt"

**Database**

DB-P08 = openmrs_rep00_b1x_pool08.db

**Input (precondition)**

patient_identifier_id=35000016. Patient P35000001 has 1 identifier(s): "X" (type format None, location behaviour None, uniqueness None, location set, preferred 0) \<- case identifier. DMN inputs: preferredIdentifierCount = 0, identifierCount = 1.

**Context data**

-

**Entry point (steps)**

1. \[setup\] Session for database P08: OpenMRS is stopped, the database is restored from the P08 snapshot, OpenMRS is started.

2. Open the OpenMRS login page, enter the administrator user name and password, click Log In (once per session).

3. Click Administration, then Search Index (Maintenance), then Rebuild Search Index; wait for "Completed" (once per session; the search boxes need the names of the loaded records).

4. Click Find/Create Patient.

5. In "Patient Identifier or Patient Name" type "Bridge P35000001", show 100 entries and wait for the results.

6. Click the row with family name P35000001 (the patient dashboard opens).

7. Open the Demographics tab and click "Edit this Patient (Short Form)".

8. Click Save (nothing changed).

9. Read the messages at the top of the page.

**Expected result**

OpenMRS saves the patient ("Observation saved"); OpenMRS saves the patient and stores the identifier as preferred. Reason: the patient has one identifier and none is preferred; OpenMRS makes the only identifier the preferred one (DMN inputs: preferredIdentifierCount = 0, identifierCount = 1).

**Supporting evidence:** database: OpenMRS makes the only identifier the preferred one.

**Actual result**

OpenMRS saved the patient (stored preferred = 1); no message of this rule was shown.

**Verdict:** PASS (decision MATCH, workflow SUCCESS).

#### TC-OM-09 PIR.R3 - Preferred Identifier Requirement, rule 3

**DMN rule**

Preferred Identifier Requirement, R3: Preferred Identifier Count = 0 AND Identifier Count != 1 -\> preferredIdentifierValid = false, reasonCode = "error.preferredIdentifier"

**Database**

DB-P08 = openmrs_rep00_b1x_pool08.db

**Input (precondition)**

patient_identifier_id=40000020. Patient P40000001 has 2 identifier(s): "X" (type format None, location behaviour None, uniqueness None, location Unknown Location (context), preferred 0) \<- case identifier; "1" (type format None, location behaviour None, uniqueness None, location Unknown Location (context), preferred 0). DMN inputs: preferredIdentifierCount = 0, identifierCount = 2.

**Context data**

-.

**Entry point (steps)**

1. \[setup\] Session for database P08: OpenMRS is stopped, the database is restored from the P08 snapshot, OpenMRS is started.

2. Open the OpenMRS login page, enter the administrator user name and password, click Log In (once per session).

3. Click Administration, then Search Index (Maintenance), then Rebuild Search Index; wait for "Completed" (once per session; the search boxes need the names of the loaded records).

4. Click Find/Create Patient.

5. In "Patient Identifier or Patient Name" type "Bridge P40000001", show 100 entries and wait for the results.

6. Click the row with family name P40000001 (the patient dashboard opens).

7. Open the Demographics tab and click "Edit this Patient (Short Form)".

8. Click Save (nothing changed).

9. Read the messages at the top of the page.

**Expected result**

OpenMRS refuses to save the patient and shows "Select a preferred identifier". Reason: the patient has two identifiers and none is preferred (DMN inputs: preferredIdentifierCount = 0, identifierCount = 2).

**Supporting evidence:** database: the patient rows are unchanged (the save is refused).

**Actual result**

OpenMRS refused to save the patient with: "Select a preferred identifier".

**Verdict:** PASS (decision MATCH, workflow EXPECTED REJECTION).

### Identifier Location Requirement (ILR)

#### TC-OM-10 ILR.R1 - Identifier Location Requirement, rule 1

**DMN rule**

Identifier Location Requirement, R1: Location Set = true -\> locationRequirementValid = true, reasonCode = "locationProvided"

**Database**

DB-P08 = openmrs_rep00_b1x_pool08.db

**Input (precondition)**

patient_identifier_id=35000016. Patient P35000001 has 1 identifier(s): "X" (type format None, location behaviour None, uniqueness None, location set, preferred 0) \<- case identifier. DMN inputs: locationSet = True, locationBehavior = None.

**Context data**

-

**Entry point (steps)**

1. \[setup\] Session for database P08: OpenMRS is stopped, the database is restored from the P08 snapshot, OpenMRS is started.

2. Open the OpenMRS login page, enter the administrator user name and password, click Log In (once per session).

3. Click Administration, then Search Index (Maintenance), then Rebuild Search Index; wait for "Completed" (once per session; the search boxes need the names of the loaded records).

4. Click Find/Create Patient.

5. In "Patient Identifier or Patient Name" type "Bridge P35000001", show 100 entries and wait for the results.

6. Click the row with family name P35000001 (the patient dashboard opens).

7. Open the Demographics tab and click "Edit this Patient (Short Form)".

8. Click Save (nothing changed).

9. Read the messages at the top of the page.

**Expected result**

No "Identifier Location cannot be null for X" message. Reason: the identifier has a location (DMN inputs: locationSet = True, locationBehavior = None).

**Supporting evidence:** OpenMRS writes no log line for this check; the database rows of the record are recorded before and after the Save.

**Actual result**

OpenMRS saved the patient; no message of this rule was shown.

**Verdict:** PASS (decision MATCH, workflow SUCCESS).

#### TC-OM-11 ILR.R2 - Identifier Location Requirement, rule 2

**DMN rule**

Identifier Location Requirement, R2: Location Set = false AND Location Behavior = "REQUIRED" -\> locationRequirementValid = false, reasonCode = "PatientIdentifier.location.null"

**Database**

DB-P46 = openmrs_rep00_b1x_pool46.db

**Input (precondition)**

patient_identifier_id=36000017. Patient P36000001 has 1 identifier(s): "X" (type format None, location behaviour REQUIRED, uniqueness None, location none, preferred 0) \<- case identifier. DMN inputs: locationSet = False, locationBehavior = REQUIRED.

**Context data**

-.

**Entry point (steps)**

1. \[setup\] Session for database P46: OpenMRS is stopped, the database is restored from the P46 snapshot, OpenMRS is started.

2. Open the OpenMRS login page, enter the administrator user name and password, click Log In (once per session).

3. Click Administration, then Search Index (Maintenance), then Rebuild Search Index; wait for "Completed" (once per session; the search boxes need the names of the loaded records).

4. Click Find/Create Patient.

5. In "Patient Identifier or Patient Name" type "Bridge P36000001", show 100 entries and wait for the results.

6. Click the row with family name P36000001 (the patient dashboard opens).

7. Open the Demographics tab and click "Edit this Patient (Short Form)".

8. Click Save (nothing changed).

9. Read the messages at the top of the page.

**Expected result**

OpenMRS refuses to save the patient and shows "Identifier Location cannot be null for X". Reason: the identifier has no location and its type requires one (DMN inputs: locationSet = False, locationBehavior = REQUIRED).

**Supporting evidence:** database: the patient rows are unchanged (the save is refused).

**Actual result**

OpenMRS refused to save the patient with: "Identifier Location cannot be null for X".

**Verdict:** PASS (decision MATCH, workflow EXPECTED REJECTION).

#### TC-OM-12 ILR.R3 - Identifier Location Requirement, rule 3

**DMN rule**

Identifier Location Requirement, R3: Location Set = false AND Location Behavior = "NOT_USED" -\> locationRequirementValid = true, reasonCode = "locationNotRequired"

**Database**

DB-P46 = openmrs_rep00_b1x_pool46.db

**Input (precondition)**

patient_identifier_id=37000018. Patient P37000001 has 1 identifier(s): "X" (type format None, location behaviour NOT_USED, uniqueness None, location none, preferred 0) \<- case identifier. DMN inputs: locationSet = False, locationBehavior = NOT_USED.

**Context data**

-

**Entry point (steps)**

1. \[setup\] Session for database P46: OpenMRS is stopped, the database is restored from the P46 snapshot, OpenMRS is started.

2. Open the OpenMRS login page, enter the administrator user name and password, click Log In (once per session).

3. Click Administration, then Search Index (Maintenance), then Rebuild Search Index; wait for "Completed" (once per session; the search boxes need the names of the loaded records).

4. Click Find/Create Patient.

5. In "Patient Identifier or Patient Name" type "Bridge P37000001", show 100 entries and wait for the results.

6. Click the row with family name P37000001 (the patient dashboard opens).

7. Open the Demographics tab and click "Edit this Patient (Short Form)".

8. Click Save (nothing changed).

9. Read the messages at the top of the page.

**Expected result**

No "Identifier Location cannot be null for X" message. Reason: the identifier has no location and its type does not use locations (DMN inputs: locationSet = False, locationBehavior = NOT_USED).

**Supporting evidence:** OpenMRS writes no log line for this check; the database rows of the record are recorded before and after the Save.

**Actual result**

OpenMRS saved the patient; no message of this rule was shown.

**Verdict:** PASS (decision MATCH, workflow SUCCESS).

### Identifier Uniqueness Check (IUC)

#### TC-OM-13 IUC.R1 - Identifier Uniqueness Check, rule 1

**DMN rule**

Identifier Uniqueness Check, R1: Uniqueness Behavior = "NON_UNIQUE" -\> identifierUniquenessValid = true, reasonCode = "nonUniqueTypeExempt"

**Database**

DB-P08 = openmrs_rep00_b1x_pool08.db

**Input (precondition)**

patient_identifier_id=44000026. Patient P1 has 1 identifier(s): "X" (type format None, location behaviour None, uniqueness NON_UNIQUE, location Unknown Location (context), preferred 0) \<- case identifier. DMN inputs: uniquenessBehavior = NON_UNIQUE, inUseByAnotherPatient = False, duplicateWithinSamePatient = True.

**Context data**

-

1 identifier(s) of the patient without a location have OpenMRS's "Unknown Location" (decision A): the location check would stop the save first.

**Entry point (steps)**

1. \[setup\] Session for database P08: OpenMRS is stopped, the database is restored from the P08 snapshot, OpenMRS is started.

2. Open the OpenMRS login page, enter the administrator user name and password, click Log In (once per session).

3. Click Administration, then Search Index (Maintenance), then Rebuild Search Index; wait for "Completed" (once per session; the search boxes need the names of the loaded records).

4. Click Find/Create Patient.

5. In "Patient Identifier or Patient Name" type "Bridge P1", show 100 entries and wait for the results.

6. Click the row with family name P1 (the patient dashboard opens).

7. Open the Demographics tab and click "Edit this Patient (Short Form)".

8. Click Save (nothing changed).

9. Read the messages at the top of the page.

**Expected result**

No "Identifier X already in use by another patient", "Identifier X already in use by this patient" message. Reason: the identifier type allows the same identifier more than once (non-unique) (DMN inputs: uniquenessBehavior = NON_UNIQUE, inUseByAnotherPatient = False, duplicateWithinSamePatient = True).

**Supporting evidence:** OpenMRS writes no log line for this check; the database rows of the record are recorded before and after the Save.

**Actual result**

OpenMRS saved the patient; no message of this rule was shown.

**Verdict:** PASS (decision MATCH, workflow SUCCESS).



#### TC-OM-15 IUC.R3 - Identifier Uniqueness Check, rule 3

**DMN rule**

Identifier Uniqueness Check, R3: In Use By Another Patient = false AND Duplicate Within Same Patient At Same Or Null Location = true -\> identifierUniquenessValid = false, reasonCode = "DuplicateIdentifierException"

**Database**

DB-P08 = openmrs_rep00_b1x_pool08.db

**Input (precondition)**

patient_identifier_id=32000001. Patient P64000001 has 3 identifier(s): "X" (type format None, location behaviour None, uniqueness None, location Unknown Location (context), preferred 1) \<- case identifier; "X" (type format None, location behaviour None, uniqueness None, location Unknown Location (context), preferred 1); "X" (type format None, location behaviour None, uniqueness None, location Unknown Location (context), preferred 1). DMN inputs: uniquenessBehavior = None, inUseByAnotherPatient = False, duplicateWithinSamePatient = True.

**Context data**

-

**Entry point (steps)**

1. \[setup\] Session for database P08: OpenMRS is stopped, the database is restored from the P08 snapshot, OpenMRS is started.

2. Open the OpenMRS login page, enter the administrator user name and password, click Log In (once per session).

3. Click Administration, then Search Index (Maintenance), then Rebuild Search Index; wait for "Completed" (once per session; the search boxes need the names of the loaded records).

4. Click Find/Create Patient.

5. In "Patient Identifier or Patient Name" type "Bridge P64000001", show 100 entries and wait for the results.

6. Click the row with family name P64000001 (the patient dashboard opens).

7. Open the Demographics tab and click "Edit this Patient (Short Form)".

8. Click "Add Identifier"; in the new row type "X" and choose the same identifier type and location as the identifier the form shows (the patient already has this identifier).

9. Click Save.

10. Read the messages at the top of the page.

**Expected result**

OpenMRS refuses to save the patient and shows "Identifier X already in use by this patient" or "Identifier X already in use by another patient". Reason: the same identifier of the same type appears more than once in this patient (DMN inputs: uniquenessBehavior = None, inUseByAnotherPatient = False, duplicateWithinSamePatient = True).

**Supporting evidence:** database: the patient rows are unchanged (the save is refused).

**Actual result**

OpenMRS refused to save the patient with: "Identifier X already in use by another patient".

**Verdict:** PASS (decision MATCH, workflow EXPECTED REJECTION).

### Identifier Format Validity (IFV)

                                                                          |

#### TC-OM-17 IFV.R2 - Identifier Format Validity, rule 2

**DMN rule**

Identifier Format Validity, R2: Identifier Blank = false AND Format Set = true AND Identifier Matches Format = false -\> identifierFormatValid = false, reasonCode = "InvalidIdentifierFormatException"

**Database**

DB-P41 = openmrs_rep00_b1x_pool41.db

**Input (precondition)**

patient_identifier_id=42000023. Patient P42000001 has 1 identifier(s): "" (type format 'a.\*', location behaviour None, uniqueness None, location Unknown Location (context), preferred 0) \<- case identifier. DMN inputs: identifierBlank = False, formatSet = True, identifierMatchesFormat = False.

**Context data**

-

1 identifier(s) of the patient without a location have OpenMRS's "Unknown Location" (decision A): the location check would stop the save first.

**Entry point (steps)**

1. \[setup\] Session for database P41: OpenMRS is stopped, the database is restored from the P41 snapshot, OpenMRS is started.

2. Open the OpenMRS login page, enter the administrator user name and password, click Log In (once per session).

3. Click Administration, then Search Index (Maintenance), then Rebuild Search Index; wait for "Completed" (once per session; the search boxes need the names of the loaded records).

4. Click Find/Create Patient.

5. In "Patient Identifier or Patient Name" type "Bridge P42000001", show 100 entries and wait for the results.

6. Click the row with family name P42000001 (the patient dashboard opens).

7. Open the Demographics tab and click "Edit this Patient (Short Form)".

8. Click Save (nothing changed).

9. Read the messages at the top of the page.

**Expected result**

OpenMRS refuses to save the patient and shows "Identifier "" does not match" or "Identifier cannot be null or blank". Reason: the identifier does not match the format of its type (DMN inputs: identifierBlank = False, formatSet = True, identifierMatchesFormat = False).

**Supporting evidence:** database: the patient rows are unchanged (the save is refused).

**Actual result**

OpenMRS refused to save the patient with: "Identifier cannot be null or blank".

**Verdict:** PASS (decision MATCH, workflow EXPECTED REJECTION).

#### TC-OM-18 IFV.R3 - Identifier Format Validity, rule 3

**DMN rule**

Identifier Format Validity, R3: Identifier Blank = false AND Format Set = true AND Identifier Matches Format = true -\> identifierFormatValid = true, reasonCode = "none"

**Database**

DB-P08 = openmrs_rep00_b1x_pool08.db

**Input (precondition)**

patient_identifier_id=42000023. Patient P42000001 has 1 identifier(s): "abc" (type format 'a.\*', location behaviour None, uniqueness None, location Unknown Location (context), preferred 0) \<- case identifier. DMN inputs: identifierBlank = False, formatSet = True, identifierMatchesFormat = True.

**Context data**

-

1 identifier(s) of the patient without a location have OpenMRS's "Unknown Location" (decision A): the location check would stop the save first.

**Entry point (steps)**

1. \[setup\] Session for database P08: OpenMRS is stopped, the database is restored from the P08 snapshot, OpenMRS is started.

2. Open the OpenMRS login page, enter the administrator user name and password, click Log In (once per session).

3. Click Administration, then Search Index (Maintenance), then Rebuild Search Index; wait for "Completed" (once per session; the search boxes need the names of the loaded records).

4. Click Find/Create Patient.

5. In "Patient Identifier or Patient Name" type "Bridge P42000001", show 100 entries and wait for the results.

6. Click the row with family name P42000001 (the patient dashboard opens).

7. Open the Demographics tab and click "Edit this Patient (Short Form)".

8. Click Save (nothing changed).

9. Read the messages at the top of the page.

**Expected result**

No "Identifier "abc" does not match", "Identifier cannot be null or blank" message. Reason: the identifier matches the format of its type (DMN inputs: identifierBlank = False, formatSet = True, identifierMatchesFormat = True).

**Supporting evidence:** OpenMRS writes no log line for this check; the database rows of the record are recorded before and after the Save.

**Actual result**

OpenMRS saved the patient; no message of this rule was shown.

**Verdict:** PASS (decision MATCH, workflow SUCCESS).

#### TC-OM-19 IFV.R4 - Identifier Format Validity, rule 4

**DMN rule**

Identifier Format Validity, R4: Identifier Blank = false AND Format Set = false -\> identifierFormatValid = true, reasonCode = "none"

**Database**

DB-P08 = openmrs_rep00_b1x_pool08.db

**Input (precondition)**

patient_identifier_id=32000001. Patient P64000001 has 3 identifier(s): "X" (type format None, location behaviour None, uniqueness None, location Unknown Location (context), preferred 1) \<- case identifier; "X" (type format None, location behaviour None, uniqueness None, location Unknown Location (context), preferred 1); "X" (type format None, location behaviour None, uniqueness None, location Unknown Location (context), preferred 1). DMN inputs: identifierBlank = False, formatSet = False, identifierMatchesFormat = False.

**Context data**

-

**Entry point (steps)**

1. \[setup\] Session for database P08: OpenMRS is stopped, the database is restored from the P08 snapshot, OpenMRS is started.

2. Open the OpenMRS login page, enter the administrator user name and password, click Log In (once per session).

3. Click Administration, then Search Index (Maintenance), then Rebuild Search Index; wait for "Completed" (once per session; the search boxes need the names of the loaded records).

4. Click Find/Create Patient.

5. In "Patient Identifier or Patient Name" type "Bridge P64000001", show 100 entries and wait for the results.

6. Click the row with family name P64000001 (the patient dashboard opens).

7. Open the Demographics tab and click "Edit this Patient (Short Form)".

8. Click Save (nothing changed).

9. Read the messages at the top of the page.

**Expected result**

No "Identifier "X" does not match", "Identifier cannot be null or blank" message. Reason: the identifier type has no format (DMN inputs: identifierBlank = False, formatSet = False, identifierMatchesFormat = False).

**Supporting evidence:** OpenMRS writes no log line for this check; the database rows of the record are recorded before and after the Save.

**Actual result**

OpenMRS saved the patient; no message of this rule was shown.

**Verdict:** PASS (decision MATCH, workflow SUCCESS).

### Patient State Date Validity (PSD)

#### TC-OM-20 PSD.R1 - Patient State Date Validity, rule 1

**DMN rule**

Patient State Date Validity, R1: Start Date Set = true AND End Date Set = true AND End Date \< startDate -\> patientStateDatesValid = false, reasonCode = "PatientState.error.endDateCannotBeBeforeStartDate"

**Database**

DB-P42 = openmrs_rep00_b1x_pool42.db

**Input (precondition)**

patient_state_id=51000001. Program enrolment 2 of 5 of patient P1; its workflow state starts the test day +1 (2026-12-17) and ends the test day (2026-12-16). DMN inputs: endDate = 0, endDateSet = True, startDate = 1, startDateSet = True.

**Context data**

-

**Entry point (steps)**

1. \[setup\] Session for database P42: OpenMRS is stopped, the database is restored from the P42 snapshot, OpenMRS is started.

2. Open the OpenMRS login page, enter the administrator user name and password, click Log In (once per session).

3. Click Administration, then Search Index (Maintenance), then Rebuild Search Index; wait for "Completed" (once per session; the search boxes need the names of the loaded records).

4. Click Find/Create Patient.

5. In "Patient Identifier or Patient Name" type "Bridge P1", show 100 entries and wait for the results.

6. Click the row with family name P1 (the patient dashboard opens).

7. Click the Overview tab.

8. In the Programs box, click the name of program enrolment 2 of 5 (an edit window opens).

9. Click Save in the edit window (nothing changed).

10. Read the error box at the top of the page if one appears; otherwise the page reloads (saved).

**Expected result**

OpenMRS refuses to save the program enrolment and shows "End date can't be before start date for a patient state". Reason: the state ends before it starts (DMN inputs: endDate = 0, endDateSet = True, startDate = 1, startDateSet = True).

**Supporting evidence:** database: the program enrolment rows are unchanged (the save is refused).

**Actual result**

OpenMRS refused to save the program enrolment with: "A javascript error has occurred: ... failed to validate with reason: states: End date can't be before start date for a patient state".

**Verdict:** PASS (decision MATCH, workflow EXPECTED REJECTION).

#### TC-OM-21 PSD.R2 - Patient State Date Validity, rule 2

**DMN rule**

Patient State Date Validity, R2: Start Date Set = false AND End Date Set = true -\> patientStateDatesValid = false, reasonCode = "PatientState.error.endDateCannotBeBeforeStartDate"

**Database**

DB-P52 = openmrs_rep00_b1x_pool52.db

**Input (precondition)**

patient_state_id=52000002. Program enrolment 3 of 5 of patient P1; its workflow state starts none and ends the test day +1 (2026-12-17). DMN inputs: endDate = 1, endDateSet = True, startDate = None, startDateSet = False.

**Context data**
current date

**Entry point (steps)**

1. \[setup\] Session for database P52: OpenMRS is stopped, the database is restored from the P52 snapshot, OpenMRS is started.

2. Open the OpenMRS login page, enter the administrator user name and password, click Log In (once per session).

3. Click Administration, then Search Index (Maintenance), then Rebuild Search Index; wait for "Completed" (once per session; the search boxes need the names of the loaded records).

4. Click Find/Create Patient.

5. In "Patient Identifier or Patient Name" type "Bridge P1", show 100 entries and wait for the results.

6. Click the row with family name P1 (the patient dashboard opens).

7. Click the Overview tab.

8. In the Programs box, click the name of program enrolment 3 of 5 (an edit window opens).

9. Click Save in the edit window (nothing changed).

10. Read the error box at the top of the page if one appears; otherwise the page reloads (saved).

**Expected result**

OpenMRS refuses to save the program enrolment and shows "End date can't be before start date for a patient state". Reason: the state has an end date but no start date (OpenMRS treats a missing start as the latest date) (DMN inputs: endDate = 1, endDateSet = True, startDate = None, startDateSet = False).

**Supporting evidence:** database: the program enrolment rows are unchanged (the save is refused).

**Actual result**

OpenMRS refused to save the program enrolment with: "A javascript error has occurred: ... failed to validate with reason: states: End date can't be before start date for a patient state".

**Verdict:** PASS (decision MATCH, workflow EXPECTED REJECTION).

#### TC-OM-22 PSD.R3 - Patient State Date Validity, rule 3

**DMN rule**

Patient State Date Validity, R3: Start Date Set = true AND End Date Set = true AND End Date \>= startDate -\> patientStateDatesValid = true, reasonCode = "closedStateValid"

**Database**

DB-P08 = openmrs_rep00_b1x_pool08.db

**Input (precondition)**

patient_state_id=51000001. Program enrolment 2 of 5 of patient P1; its workflow state starts the test day +1 (2026-12-17) and ends the test day +1 (2026-12-17). DMN inputs: endDate = 1, endDateSet = True, startDate = 1, startDateSet = True.

**Context data**

current date.

**Entry point (steps)**

1. \[setup\] Session for database P08: OpenMRS is stopped, the database is restored from the P08 snapshot, OpenMRS is started.

2. Open the OpenMRS login page, enter the administrator user name and password, click Log In (once per session).

3. Click Administration, then Search Index (Maintenance), then Rebuild Search Index; wait for "Completed" (once per session; the search boxes need the names of the loaded records).

4. Click Find/Create Patient.

5. In "Patient Identifier or Patient Name" type "Bridge P1", show 100 entries and wait for the results.

6. Click the row with family name P1 (the patient dashboard opens).

7. Click the Overview tab.

8. In the Programs box, click the name of program enrolment 2 of 5 (an edit window opens).

9. Click Save in the edit window (nothing changed).

10. Read the error box at the top of the page if one appears; otherwise the page reloads (saved).

**Expected result**

No "End date can't be before start date for a patient state" message. Reason: the state ends on the day it starts (not before) (DMN inputs: endDate = 1, endDateSet = True, startDate = 1, startDateSet = True).

**Supporting evidence:** OpenMRS writes no log line for this check; the database rows of the record are recorded before and after the Save.

**Actual result**

OpenMRS saved the program enrolment; no message of this rule was shown.

**Verdict:** PASS (decision MATCH, workflow SUCCESS).

#### TC-OM-23 PSD.R4 - Patient State Date Validity, rule 4

**DMN rule**

Patient State Date Validity, R4: End Date Set = false -\> patientStateDatesValid = true, reasonCode = "openEndedState"

**Database**

DB-P12 = openmrs_rep00_b1x_pool12.db

**Input (precondition)**

patient_state_id=54000004. Program enrolment 5 of 5 of patient P1; its workflow state starts the test day +1 (2026-12-17) and ends none. DMN inputs: endDate = None, endDateSet = False, startDate = 1, startDateSet = True.

**Context data**

-.

**Entry point (steps)**

1. \[setup\] Session for database P12: OpenMRS is stopped, the database is restored from the P12 snapshot, OpenMRS is started.

2. Open the OpenMRS login page, enter the administrator user name and password, click Log In (once per session).

3. Click Administration, then Search Index (Maintenance), then Rebuild Search Index; wait for "Completed" (once per session; the search boxes need the names of the loaded records).

4. Click Find/Create Patient.

5. In "Patient Identifier or Patient Name" type "Bridge P1", show 100 entries and wait for the results.

6. Click the row with family name P1 (the patient dashboard opens).

7. Click the Overview tab.

8. In the Programs box, click the name of program enrolment 5 of 5 (an edit window opens).

9. Click Save in the edit window (nothing changed).

10. Read the error box at the top of the page if one appears; otherwise the page reloads (saved).

**Expected result**

No "End date can't be before start date for a patient state" message. Reason: the state has no end date (DMN inputs: endDate = None, endDateSet = False, startDate = 1, startDateSet = True).

**Supporting evidence:** OpenMRS writes no log line for this check; the database rows of the record are recorded before and after the Save.

**Actual result**

OpenMRS saved the program enrolment; no message of this rule was shown.

**Verdict:** PASS (decision MATCH, workflow SUCCESS).

### Concept Locale-Preferred-Name Uniqueness (CLP)

#### TC-OM-24 CLP.R1 - Concept Locale-Preferred-Name Uniqueness, rule 1

**DMN rule**

Concept Locale-Preferred-Name Uniqueness, R1: Locale Preferred Name Count \>= 2 -\> localePreferredNameValid = false, reasonCode = "Concept.error.multipleLocalePreferredNames"

**Database**

DB-P08 = openmrs_rep00_b1x_pool08.db

**Input (precondition)**

concept_name_id=1. Concept with 4 name(s): "BRIDGE N1" (es, synonym, locale-preferred 1, deleted 0) \<- case name; "BRIDGE N2" (es, synonym, locale-preferred 1, deleted 0); "BRIDGE N3" (es, synonym, locale-preferred 1, deleted 0); "BRIDGE ctx C1" (en, FULLY_SPECIFIED, locale-preferred 0, deleted 0). DMN inputs: localePreferredNameCount = 3.

**Context data**

-

**Entry point (steps)**

1. \[setup\] Session for database P08: OpenMRS is stopped, the database is restored from the P08 snapshot, OpenMRS is started.

2. Open the OpenMRS login page, enter the administrator user name and password, click Log In (once per session).

3. Click Administration, then Search Index (Maintenance), then Rebuild Search Index; wait for "Completed" (once per session; the search boxes need the names of the loaded records).

4. Click Dictionary.

5. In "Find a concept" type "BRIDGE ctx C1", show 100 entries and wait for the results.

6. Click the result "BRIDGE ctx C1" (the concept page opens).

7. Click Edit at the top of the concept page.

8. Click Save Concept (nothing changed).

9. Read the messages at the top of the page.

**Expected result**

OpenMRS refuses to save the concept and shows "Only one preferred name is allowed for each locale". Reason: the locale of the case name has more than one preferred name (DMN inputs: localePreferredNameCount = 3).

**Supporting evidence:** log WARN "ConceptValidator ... Found multiple preferred names in locale 'es'"; database: the concept rows are unchanged (the save is refused).

**Actual result**

OpenMRS refused to save the concept with: "Only one preferred name is allowed for each locale".

**Verdict:** PASS (decision MATCH, workflow EXPECTED REJECTION).

#### TC-OM-25 CLP.R2 - Concept Locale-Preferred-Name Uniqueness, rule 2

**DMN rule**

Concept Locale-Preferred-Name Uniqueness, R2: Locale Preferred Name Count \<= 1 -\> localePreferredNameValid = true, reasonCode = "none"

**Database**

DB-P08 = openmrs_rep00_b1x_pool08.db

**Input (precondition)**

concept_name_id=23000025. Concept with 2 name(s): "BRIDGE N23000025" (fr, synonym, locale-preferred 1, deleted 0) \<- case name; "BRIDGE ctx C2000000001" (en, FULLY_SPECIFIED, locale-preferred 0, deleted 0). DMN inputs: localePreferredNameCount = 0.

**Context data**

-

**Entry point (steps)**

1. \[setup\] Session for database P08: OpenMRS is stopped, the database is restored from the P08 snapshot, OpenMRS is started.

2. Open the OpenMRS login page, enter the administrator user name and password, click Log In (once per session).

3. Click Administration, then Search Index (Maintenance), then Rebuild Search Index; wait for "Completed" (once per session; the search boxes need the names of the loaded records).

4. Click Dictionary.

5. In "Find a concept" type "BRIDGE ctx C2000000001", show 100 entries and wait for the results.

6. Click the result "BRIDGE ctx C2000000001" (the concept page opens).

7. Click Edit at the top of the concept page.

8. Click Save Concept (nothing changed).

9. Read the messages at the top of the page.

**Expected result**

No "Only one preferred name is allowed for each locale" message. Reason: the locale of the case name has no preferred name (DMN inputs: localePreferredNameCount = 0).

**Supporting evidence:** no log line "Found multiple preferred names in locale 'fr'".

**Actual result**

OpenMRS saved the concept; no message of this rule was shown.

**Verdict:** PASS (decision MATCH, workflow SUCCESS).

### Concept Fully-Specified-Name Uniqueness Per Locale (CFU)

#### TC-OM-26 CFU.R1 - Concept Fully-Specified-Name Uniqueness Per Locale, rule 1

**DMN rule**

Concept Fully-Specified-Name Uniqueness Per Locale, R1: Fully Specified Name Count In Locale \>= 2 -\> fullySpecifiedNameValid = false, reasonCode = "Concept.error.multipleFullySpecifiedNames"

**Database**

DB-P08 = openmrs_rep00_b1x_pool08.db

**Input (precondition)**

concept_name_id=6000019. Concept with 3 name(s): "BRIDGE N6000019" (fr, FULLY_SPECIFIED, locale-preferred None, deleted 0) \<- case name; "BRIDGE N6000020" (fr, FULLY_SPECIFIED, locale-preferred None, deleted 0); "BRIDGE N6000021" (fr, FULLY_SPECIFIED, locale-preferred None, deleted 0). DMN inputs: fullySpecifiedNameCountInLocale = 3.

**Context data**

-

**Entry point (steps)**

1. \[setup\] Session for database P08: OpenMRS is stopped, the database is restored from the P08 snapshot, OpenMRS is started.

2. Open the OpenMRS login page, enter the administrator user name and password, click Log In (once per session).

3. Click Administration, then Search Index (Maintenance), then Rebuild Search Index; wait for "Completed" (once per session; the search boxes need the names of the loaded records).

4. Click Dictionary.

5. In "Find a concept" type "BRIDGE ctx C8000001", show 100 entries and wait for the results.

6. Click the result "BRIDGE ctx C8000001" (the concept page opens).

7. Click "Next" at the top of the concept page (the next concept in the dictionary is the case concept; it has no English name, and the French concept search fails, fault F-2).

8. Click Edit at the top of the concept page.

9. Click Save Concept (nothing changed).

10. Read the messages at the top of the page.

**Expected result**

OpenMRS refuses to save the concept and shows "Only one fully specifies name is allowed for each locale". Reason: the locale of the case name has more than one fully specified name (DMN inputs: fullySpecifiedNameCountInLocale = 3).

**Supporting evidence:** log WARN "ConceptValidator ... Found multiple fully specified names in locale 'fr'"; database: the concept rows are unchanged (the save is refused).

**Actual result**

OpenMRS refused to save the concept with: "Only one fully specifies name is allowed for each locale".

**Verdict:** PASS (decision MATCH, workflow EXPECTED REJECTION).

#### TC-OM-27 CFU.R2 - Concept Fully-Specified-Name Uniqueness Per Locale, rule 2

**DMN rule**

Concept Fully-Specified-Name Uniqueness Per Locale, R2: Fully Specified Name Count In Locale \<= 1 -\> fullySpecifiedNameValid = true, reasonCode = "none"

**Database**

DB-P08 = openmrs_rep00_b1x_pool08.db

**Input (precondition)**

concept_name_id=23000025. Concept with 2 name(s): "BRIDGE N23000025" (fr, synonym, locale-preferred 1, deleted 0) \<- case name; "BRIDGE ctx C2000000001" (en, FULLY_SPECIFIED, locale-preferred 0, deleted 0). DMN inputs: fullySpecifiedNameCountInLocale = 0.

**Context data**
-

**Entry point (steps)**

1. \[setup\] Session for database P08: OpenMRS is stopped, the database is restored from the P08 snapshot, OpenMRS is started.

2. Open the OpenMRS login page, enter the administrator user name and password, click Log In (once per session).

3. Click Administration, then Search Index (Maintenance), then Rebuild Search Index; wait for "Completed" (once per session; the search boxes need the names of the loaded records).

4. Click Dictionary.

5. In "Find a concept" type "BRIDGE ctx C2000000001", show 100 entries and wait for the results.

6. Click the result "BRIDGE ctx C2000000001" (the concept page opens).

7. Click Edit at the top of the concept page.

8. Click Save Concept (nothing changed).

9. Read the messages at the top of the page.

**Expected result**

No "Only one fully specifies name is allowed for each locale" message. Reason: the locale of the case name has no fully specified name (DMN inputs: fullySpecifiedNameCountInLocale = 0).

**Supporting evidence:** no log line "Found multiple fully specified names in locale 'fr'".

**Actual result**

OpenMRS saved the concept; no message of this rule was shown.

**Verdict:** PASS (decision MATCH, workflow SUCCESS).

### Concept Short-Name Uniqueness Per Locale (CSU)

#### TC-OM-28 CSU.R1 - Concept Short-Name Uniqueness Per Locale, rule 1

**DMN rule**

Concept Short-Name Uniqueness Per Locale, R1: Short Name Count In Locale \>= 2 -\> shortNameValid = false, reasonCode = "Concept.error.multipleShortNames"

**Database**

DB-P08 = openmrs_rep00_b1x_pool08.db

**Input (precondition)**

concept_name_id=4000013. Concept with 4 name(s): "BRIDGE N4000013" (es, SHORT, locale-preferred None, deleted 0) \<- case name; "BRIDGE N4000014" (es, SHORT, locale-preferred None, deleted 0); "BRIDGE N4000015" (es, SHORT, locale-preferred None, deleted 0); "BRIDGE ctx C8000001" (en, FULLY_SPECIFIED, locale-preferred 0, deleted 0). DMN inputs: shortNameCountInLocale = 3.

**Context data**

-

**Entry point (steps)**

1. \[setup\] Session for database P08: OpenMRS is stopped, the database is restored from the P08 snapshot, OpenMRS is started.

2. Open the OpenMRS login page, enter the administrator user name and password, click Log In (once per session).

3. Click Administration, then Search Index (Maintenance), then Rebuild Search Index; wait for "Completed" (once per session; the search boxes need the names of the loaded records).

4. Click Dictionary.

5. In "Find a concept" type "BRIDGE ctx C8000001", show 100 entries and wait for the results.

6. Click the result "BRIDGE ctx C8000001" (the concept page opens).

7. Click Edit at the top of the concept page.

8. Click Save Concept (nothing changed).

9. Read the messages at the top of the page.

**Expected result**

OpenMRS refuses to save the concept and shows "Only one short name is allowed for each locale". Reason: the locale of the case name has more than one short name (DMN inputs: shortNameCountInLocale = 3).

**Supporting evidence:** log WARN "ConceptValidator ... Found multiple short names in locale 'es'"; database: the concept rows are unchanged (the save is refused).

**Actual result**

OpenMRS refused to save the concept with: "Only one short name is allowed for each locale".

**Verdict:** PASS (decision MATCH, workflow EXPECTED REJECTION).

#### TC-OM-29 CSU.R2 - Concept Short-Name Uniqueness Per Locale, rule 2

**DMN rule**

Concept Short-Name Uniqueness Per Locale, R2: Short Name Count In Locale \<= 1 -\> shortNameValid = true, reasonCode = "none"

**Database**

DB-P08 = openmrs_rep00_b1x_pool08.db

**Input (precondition)**

concept_name_id=23000025. Concept with 2 name(s): "BRIDGE N23000025" (fr, synonym, locale-preferred 1, deleted 0) \<- case name; "BRIDGE ctx C2000000001" (en, FULLY_SPECIFIED, locale-preferred 0, deleted 0). DMN inputs: shortNameCountInLocale = 0.

**Context data**

-

**Entry point (steps)**

1. \[setup\] Session for database P08: OpenMRS is stopped, the database is restored from the P08 snapshot, OpenMRS is started.

2. Open the OpenMRS login page, enter the administrator user name and password, click Log In (once per session).

3. Click Administration, then Search Index (Maintenance), then Rebuild Search Index; wait for "Completed" (once per session; the search boxes need the names of the loaded records).

4. Click Dictionary.

5. In "Find a concept" type "BRIDGE ctx C2000000001", show 100 entries and wait for the results.

6. Click the result "BRIDGE ctx C2000000001" (the concept page opens).

7. Click Edit at the top of the concept page.

8. Click Save Concept (nothing changed).

9. Read the messages at the top of the page.

**Expected result**

No "Only one short name is allowed for each locale" message. Reason: the locale of the case name has no short name (DMN inputs: shortNameCountInLocale = 0).

**Supporting evidence:** no log line "Found multiple short names in locale 'fr'".

**Actual result**

OpenMRS saved the concept; no message of this rule was shown.

**Verdict:** PASS (decision MATCH, workflow SUCCESS).

### Concept Fully-Specified-Name Presence Requirement (CFP)

#### TC-OM-30 CFP.R1 - Concept Fully-Specified-Name Presence Requirement, rule 1

**DMN rule**

Concept Fully-Specified-Name Presence Requirement, R1: Fully Specified Name Count \>= 1 -\> fullySpecifiedNamePresent = true, reasonCode = "none"

**Database**

DB-P08 = openmrs_rep00_b1x_pool08.db

**Input (precondition)**

concept_name_id=7000022. Concept with 3 name(s): "BRIDGE N7000022" (fr, FULLY_SPECIFIED, locale-preferred None, deleted 0) \<- case name; "BRIDGE N7000023" (it, FULLY_SPECIFIED, locale-preferred None, deleted 0); "BRIDGE N7000024" (pt, FULLY_SPECIFIED, locale-preferred None, deleted 0). DMN inputs: fullySpecifiedNameCount = 3.

**Context data**

-

**Entry point (steps)**

1. \[setup\] Session for database P08: OpenMRS is stopped, the database is restored from the P08 snapshot, OpenMRS is started.

2. Open the OpenMRS login page, enter the administrator user name and password, click Log In (once per session).

3. Click Administration, then Search Index (Maintenance), then Rebuild Search Index; wait for "Completed" (once per session; the search boxes need the names of the loaded records).

4. Click Dictionary.

5. In "Find a concept" type "BRIDGE ctx C8000001", show 100 entries and wait for the results.

6. Click the result "BRIDGE ctx C8000001" (the concept page opens).

7. Click "Next" at the top of the concept page 2 times (the case concept is the 2th next concept in the dictionary; it has no English name, and the French concept search fails, fault F-2).

8. Click Edit at the top of the concept page.

9. Click Save Concept (nothing changed).

10. Read the messages at the top of the page.

**Expected result**

No "No fully specified name for this concept", "At least one non-empty name is required" message. Reason: the concept has fully specified names (DMN inputs: fullySpecifiedNameCount = 3).

**Supporting evidence:** OpenMRS writes no log line for this check; the database rows of the record are recorded before and after the Save.

**Actual result**

OpenMRS saved the concept; no message of this rule was shown.

**Verdict:** PASS (decision MATCH, workflow SUCCESS).

#### TC-OM-31 CFP.R2 - Concept Fully-Specified-Name Presence Requirement, rule 2

**DMN rule**

Concept Fully-Specified-Name Presence Requirement, R2: Fully Specified Name Count = 0 -\> fullySpecifiedNamePresent = false, reasonCode = "Concept.error.no.FullySpecifiedName"

**Database**

DB-P08 = openmrs_rep00_b1x_pool08.db

**Input (precondition)**

concept_name_id=1000004. Concept with 3 name(s): "BRIDGE N1000004" (es, synonym, locale-preferred 1, deleted 0) \<- case name; "BRIDGE N1000005" (es, synonym, locale-preferred 1, deleted 0); "BRIDGE N1000006" (es, synonym, locale-preferred 1, deleted 0). DMN inputs: fullySpecifiedNameCount = 0.

**Context data**

-

**Entry point (steps)**

1. \[setup\] Session for database P08: OpenMRS is stopped, the database is restored from the P08 snapshot, OpenMRS is started.

2. Open the OpenMRS login page, enter the administrator user name and password, click Log In (once per session).

3. Click Administration, then Search Index (Maintenance), then Rebuild Search Index; wait for "Completed" (once per session; the search boxes need the names of the loaded records).

4. Click "Spanish" at the bottom of the page (the concept has Spanish names only).

5. Click Diccionario (Dictionary).

6. In "Find a concept" type "BRIDGE N1000004", show 100 entries and wait for the results.

7. Click the result "BRIDGE N1000004" (the concept page opens).

8. Click "English (United States)" at the bottom of the page (the same concept page, in English).

9. Click Edit at the top of the concept page.

10. Click Save Concept (nothing changed).

11. Read the messages at the top of the page.

**Expected result**

OpenMRS refuses to save the concept and shows "No fully specified name for this concept" or "At least one non-empty name is required". Reason: the concept has no fully specified name in any locale (DMN inputs: fullySpecifiedNameCount = 0).

**Supporting evidence:** database: the concept rows are unchanged (the save is refused).

**Actual result**

OpenMRS refused to save the concept with: "At least one non-empty name is required".

**Verdict:** PASS (decision MATCH, workflow EXPECTED REJECTION).

### Concept Preferred Name Validity (CPN)

#### TC-OM-32 CPN.R1 - Concept Preferred Name Validity, rule 1

**DMN rule**

Concept Preferred Name Validity, R1: Locale Preferred = false -\> preferredNameValid = true, reasonCode = "notApplicable"

**Database**

DB-P42 = openmrs_rep00_b1x_pool42.db

**Input (precondition)**

concept_name_id=23000025. Concept with 2 name(s): "BRIDGE N23000025" (fr, synonym, locale-preferred 0, deleted 0) \<- case name; "BRIDGE ctx C2000000001" (en, FULLY_SPECIFIED, locale-preferred 0, deleted 0). DMN inputs: localePreferred = 0, isIndexTerm = False, isShortName = False, voided = X.

**Context data**

-


**Entry point (steps)**

1. \[setup\] Session for database P42: OpenMRS is stopped, the database is restored from the P42 snapshot, OpenMRS is started.

2. Open the OpenMRS login page, enter the administrator user name and password, click Log In (once per session).

3. Click Administration, then Search Index (Maintenance), then Rebuild Search Index; wait for "Completed" (once per session; the search boxes need the names of the loaded records).

4. Click Dictionary.

5. In "Find a concept" type "BRIDGE ctx C2000000001", show 100 entries and wait for the results.

6. Click the result "BRIDGE ctx C2000000001" (the concept page opens).

7. Click Edit at the top of the concept page.

8. Click Save Concept (nothing changed).

9. Read the messages at the top of the page.

**Expected result**

No "An index term cannot be the preferred name", "A short name cannot be the preferred name", "A deleted concept name can't be the preferred name" message. Reason: the case name is not a preferred name (DMN inputs: localePreferred = 0, isIndexTerm = False, isShortName = False, voided = X).

**Supporting evidence:** OpenMRS writes no log line for this check; the database rows of the record are recorded before and after the Save.

**Actual result**

OpenMRS saved the concept; no message of this rule was shown.

**Verdict:** PASS (decision MATCH, workflow SUCCESS).

#### TC-OM-33 CPN.R2 - Concept Preferred Name Validity, rule 2

**DMN rule**

Concept Preferred Name Validity, R2: Locale Preferred = true AND Is Index Term = true -\> preferredNameValid = false, reasonCode = "Concept.error.preferredName.is.indexTerm"

**Database**

DB-P52 = openmrs_rep00_b1x_pool52.db

**Input (precondition)**

concept_name_id=25000027. Concept with 2 name(s): "BRIDGE N25000027" (fr, INDEX_TERM, locale-preferred 1, deleted 0) \<- case name; "BRIDGE ctx C2000000003" (en, FULLY_SPECIFIED, locale-preferred 0, deleted 0). DMN inputs: localePreferred = 1, isIndexTerm = True, isShortName = False, voided = X.

**Context data**

-

**Entry point (steps)**

1. \[setup\] Session for database P52: OpenMRS is stopped, the database is restored from the P52 snapshot, OpenMRS is started.

2. Open the OpenMRS login page, enter the administrator user name and password, click Log In (once per session).

3. Click Administration, then Search Index (Maintenance), then Rebuild Search Index; wait for "Completed" (once per session; the search boxes need the names of the loaded records).

4. Click Dictionary.

5. In "Find a concept" type "BRIDGE ctx C2000000003", show 100 entries and wait for the results.

6. Click the result "BRIDGE ctx C2000000003" (the concept page opens).

7. Click Edit at the top of the concept page.

8. Click Save Concept (nothing changed).

9. Read the messages at the top of the page.

**Expected result**

OpenMRS refuses to save the concept and shows "An index term cannot be the preferred name". Reason: the preferred name is an index term (DMN inputs: localePreferred = 1, isIndexTerm = True, isShortName = False, voided = X).

**Supporting evidence:** log WARN "ConceptValidator ... Preferred name in locale 'fr' shouldn't be an index term"; database: the concept rows are unchanged (the save is refused).

**Actual result**

OpenMRS refused to save the concept with: "An index term cannot be the preferred name".

**Verdict:** PASS (decision MATCH, workflow EXPECTED REJECTION).

#### TC-OM-34 CPN.R3 - Concept Preferred Name Validity, rule 3

**DMN rule**

Concept Preferred Name Validity, R3: Locale Preferred = true AND Is Index Term = false AND Is Short Name = true -\> preferredNameValid = false, reasonCode = "Concept.error.preferredName.is.shortName"

**Database**

DB-P41 = openmrs_rep00_b1x_pool41.db

**Input (precondition)**

concept_name_id=25000027. Concept with 2 name(s): "BRIDGE N25000027" (fr, SHORT, locale-preferred 1, deleted 0) \<- case name; "BRIDGE ctx C2000000003" (en, FULLY_SPECIFIED, locale-preferred 0, deleted 0). DMN inputs: localePreferred = 1, isIndexTerm = False, isShortName = True, voided = X.

**Context data**

-

**Entry point (steps)**

1. \[setup\] Session for database P41: OpenMRS is stopped, the database is restored from the P41 snapshot, OpenMRS is started.

2. Open the OpenMRS login page, enter the administrator user name and password, click Log In (once per session).

3. Click Administration, then Search Index (Maintenance), then Rebuild Search Index; wait for "Completed" (once per session; the search boxes need the names of the loaded records).

4. Click Dictionary.

5. In "Find a concept" type "BRIDGE ctx C2000000003", show 100 entries and wait for the results.

6. Click the result "BRIDGE ctx C2000000003" (the concept page opens).

7. Click Edit at the top of the concept page.

8. Click Save Concept (nothing changed).

9. Read the messages at the top of the page.

**Expected result**

OpenMRS refuses to save the concept and shows "A short name cannot be the preferred name". Reason: the preferred name is a short name (DMN inputs: localePreferred = 1, isIndexTerm = False, isShortName = True, voided = X).

**Supporting evidence:** log WARN "ConceptValidator ... Preferred name in locale 'fr' shouldn't be a short name"; database: the concept rows are unchanged (the save is refused).

**Actual result**

OpenMRS refused to save the concept with: "A short name cannot be the preferred name".

**Verdict:** PASS (decision MATCH, workflow EXPECTED REJECTION).

#### TC-OM-35 CPN.R4 - Concept Preferred Name Validity, rule 4

**DMN rule**

Concept Preferred Name Validity, R4: Locale Preferred = true AND Is Index Term = false AND Is Short Name = false AND Voided = true -\> preferredNameValid = false, reasonCode = "Concept.error.preferredName.is.voided"

**Database**

DB-P08 = openmrs_rep00_b1x_pool08.db

**Input (precondition)**

concept_name_id=26000028. Concept with 2 name(s): "BRIDGE N26000028" (fr, FULLY_SPECIFIED, locale-preferred 1, deleted 1) \<- case name; "BRIDGE ctx C2000000004" (en, FULLY_SPECIFIED, locale-preferred 0, deleted 0). DMN inputs: localePreferred = 1, isIndexTerm = False, isShortName = False, voided = 1.

**Context data**

-

**Entry point (steps)**

1. \[setup\] Session for database P08: OpenMRS is stopped, the database is restored from the P08 snapshot, OpenMRS is started.

2. Open the OpenMRS login page, enter the administrator user name and password, click Log In (once per session).

3. Click Administration, then Search Index (Maintenance), then Rebuild Search Index; wait for "Completed" (once per session; the search boxes need the names of the loaded records).

4. Click Dictionary.

5. In "Find a concept" type "BRIDGE ctx C2000000004", show 100 entries and wait for the results.

6. Click the result "BRIDGE ctx C2000000004" (the concept page opens).

7. Click Edit at the top of the concept page.

8. Click Save Concept (nothing changed).

9. Read the messages at the top of the page.

**Expected result**

OpenMRS refuses to save the concept and shows "A deleted concept name can't be the preferred name". Reason: the preferred name is deleted (voided) (DMN inputs: localePreferred = 1, isIndexTerm = False, isShortName = False, voided = 1).

**Supporting evidence:** log WARN "ConceptValidator ... Preferred name in locale 'fr' shouldn't be a voided name"; database: the concept rows are unchanged (the save is refused).

**Actual result**

OpenMRS saved the concept.

**Verdict:** FAIL (decision MISMATCH, workflow SUCCESS).

#### TC-OM-36 CPN.R5 - Concept Preferred Name Validity, rule 5

**DMN rule**

Concept Preferred Name Validity, R5: Locale Preferred = true AND Is Index Term = false AND Is Short Name = false AND Voided = false -\> preferredNameValid = true, reasonCode = "none"

**Database**

DB-P08 = openmrs_rep00_b1x_pool08.db

**Input (precondition)**

concept_name_id=1. Concept with 4 name(s): "BRIDGE N1" (es, synonym, locale-preferred 1, deleted 0) \<- case name; "BRIDGE N2" (es, synonym, locale-preferred 1, deleted 0); "BRIDGE N3" (es, synonym, locale-preferred 1, deleted 0); "BRIDGE ctx C1" (en, FULLY_SPECIFIED, locale-preferred 0, deleted 0). DMN inputs: localePreferred = 1, isIndexTerm = False, isShortName = False, voided = 0.

**Context data**

-

**Entry point (steps)**

1. \[setup\] Session for database P08: OpenMRS is stopped, the database is restored from the P08 snapshot, OpenMRS is started.

2. Open the OpenMRS login page, enter the administrator user name and password, click Log In (once per session).

3. Click Administration, then Search Index (Maintenance), then Rebuild Search Index; wait for "Completed" (once per session; the search boxes need the names of the loaded records).

4. Click Dictionary.

5. In "Find a concept" type "BRIDGE ctx C1", show 100 entries and wait for the results.

6. Click the result "BRIDGE ctx C1" (the concept page opens).

7. Click Edit at the top of the concept page.

8. Click Save Concept (nothing changed).

9. Read the messages at the top of the page.

**Expected result**

No "An index term cannot be the preferred name", "A short name cannot be the preferred name", "A deleted concept name can't be the preferred name" message. Reason: the preferred name is neither an index term nor a short name and is not deleted (DMN inputs: localePreferred = 1, isIndexTerm = False, isShortName = False, voided = 0).

**Supporting evidence:** OpenMRS writes no log line for this check; the database rows of the record are recorded before and after the Save.

**Actual result**

OpenMRS refused to save the concept with: "Only one preferred name is allowed for each locale".

**Verdict:** PASS (decision MATCH, workflow REJECTED BY OTHER CHECK).

### Obs Value Required By Datatype (OVR)

#### TC-OM-37 OVR.R1 - Obs Value Required By Datatype, rule 1

**DMN rule**

Obs Value Required By Datatype, R1: Is Obs Group = true -\> requiredValueColumn = "none (obs group must carry no value column)"

**Database**

DB-P08 = openmrs_rep00_b1x_pool08.db

**Input (precondition)**

obs_id=16000001. Generated observation of person P8000001, concept "BRIDGE ctx C8000001" (datatype X), date 2000-01-01, value empty; the observation is an obs group (it has a member observation). DMN inputs: isObsGroup = True, conceptDatatype = 1.

**Context data**

-.

**Entry point (steps)**

1. \[setup\] Session for database P08: OpenMRS is stopped, the database is restored from the P08 snapshot, OpenMRS is started.

2. Open the OpenMRS login page, enter the administrator user name and password, click Log In (once per session).

3. Click Administration, then Search Index (Maintenance), then Rebuild Search Index; wait for "Completed" (once per session; the search boxes need the names of the loaded records).

4. Click Administration, then Manage Observations.

5. Person: type "Bridge P8000001", pick it from the list and click Search.

6. Click the value link of the observation of "BRIDGE ctx C8000001" dated 01/01/2000.

7. Edit Reason: type "BRIDGE validation"; click Save Observation.

8. Read the messages on the page.

**Expected result**

No "Cannot be empty or null" message. Reason: the observation is a group: a group has no value of its own (DMN inputs: isObsGroup = True, conceptDatatype = 1).

**Supporting evidence:** OpenMRS writes no log line for this check; the database rows of the record are recorded before and after the Save.

**Actual result**

OpenMRS saved the observation; no message of this rule was shown.

**Verdict:** PASS (decision MATCH, workflow SUCCESS).

#### TC-OM-38 OVR.R2 - Obs Value Required By Datatype, rule 2

**DMN rule**

Obs Value Required By Datatype, R2: Is Obs Group = false AND Concept Datatype = "Boolean" -\> requiredValueColumn = "value_coded (via true/false concept -- no value_boolean column exists)"

**Database**

DB-P49 = openmrs_rep00_b1x_pool49.db

**Input (precondition)**

obs_id=35000011. Observation of person P1, concept "BRIDGE ctx C16000002" (datatype Boolean), date 2000-01-01, value empty. DMN inputs: isObsGroup = False, conceptDatatype = Boolean.

**Context data**

-

**Entry point (steps)**

1. \[setup\] Session for database P49: OpenMRS is stopped, the database is restored from the P49 snapshot, OpenMRS is started.

2. Open the OpenMRS login page, enter the administrator user name and password, click Log In (once per session).

3. Click Administration, then Search Index (Maintenance), then Rebuild Search Index; wait for "Completed" (once per session; the search boxes need the names of the loaded records).

4. Click Administration, then Manage Observations, then Add Observation.

5. Person: type "Bridge P1" and pick "Bridge P1" from the list.

6. Observation Date: type 01/01/2000.

7. Question Concept: type "BRIDGE ctx C16000002" and pick it from the list.

8. Leave the Boolean answer empty (the generated value is empty).

9. Click Save Observation.

10. Read the messages on the page.

**Expected result**

OpenMRS refuses to save the observation and shows "Cannot be empty or null" at the Boolean answer. Reason: the concept is Boolean, so the Boolean answer is the required value (DMN inputs: isObsGroup = False, conceptDatatype = Boolean).

**Supporting evidence:** database: no new observation is stored.

**Actual result**

OpenMRS refused to save the observation with: "error.noValue" \| "Cannot be empty or null".

**Verdict:** PASS (decision MATCH, workflow EXPECTED REJECTION).

#### TC-OM-39 OVR.R3 - Obs Value Required By Datatype, rule 3

**DMN rule**

Obs Value Required By Datatype, R3: Is Obs Group = false AND Concept Datatype = "Coded" -\> requiredValueColumn = "value_coded"

**Database**

DB-P52 = openmrs_rep00_b1x_pool52.db

**Input (precondition)**

obs_id=35000011. Observation of person P1, concept "BRIDGE ctx C17000003" (datatype Coded), date 2000-01-01, value empty. DMN inputs: isObsGroup = False, conceptDatatype = Coded.

**Context data**

-

**Entry point (steps)**

1. \[setup\] Session for database P52: OpenMRS is stopped, the database is restored from the P52 snapshot, OpenMRS is started.

2. Open the OpenMRS login page, enter the administrator user name and password, click Log In (once per session).

3. Click Administration, then Search Index (Maintenance), then Rebuild Search Index; wait for "Completed" (once per session; the search boxes need the names of the loaded records).

4. Click Administration, then Manage Observations, then Add Observation.

5. Person: type "Bridge P1" and pick "Bridge P1" from the list.

6. Observation Date: type 01/01/2000.

7. Question Concept: type "BRIDGE ctx C17000003" and pick it from the list.

8. Leave the Coded answer empty (the generated value is empty).

9. Click Save Observation.

10. Read the messages on the page.

**Expected result**

OpenMRS refuses to save the observation and shows "Cannot be empty or null" at the Coded answer. Reason: the concept is Coded, so the coded answer is the required value (DMN inputs: isObsGroup = False, conceptDatatype = Coded).

**Supporting evidence:** database: no new observation is stored.

**Actual result**

OpenMRS refused to save the observation with: "A javascript error has occurred: Cannot invoke "java.lang.Boolean.booleanValue()" because the return value of "org.openmrs.ConceptName.isPreferred()" is null" \| "error.noValue" \| "Cannot be empty or null".

**Verdict:** PASS (decision MATCH, workflow EXPECTED REJECTION).

#### TC-OM-40 OVR.R4 - Obs Value Required By Datatype, rule 4

**DMN rule**

Obs Value Required By Datatype, R4: Is Obs Group = false AND Concept Datatype in ("Datetime","Date","Time") -\> requiredValueColumn = "value_datetime"

**Database**

DB-P41 = openmrs_rep00_b1x_pool41.db

**Input (precondition)**

obs_id=35000011. Observation of person P1, concept "BRIDGE ctx C18000004" (datatype Date), date 2000-01-01, value empty. DMN inputs: isObsGroup = False, conceptDatatype = Date.

**Context data**

-
**Entry point (steps)**

1. \[setup\] Session for database P41: OpenMRS is stopped, the database is restored from the P41 snapshot, OpenMRS is started.

2. Open the OpenMRS login page, enter the administrator user name and password, click Log In (once per session).

3. Click Administration, then Search Index (Maintenance), then Rebuild Search Index; wait for "Completed" (once per session; the search boxes need the names of the loaded records).

4. Click Administration, then Manage Observations, then Add Observation.

5. Person: type "Bridge P1" and pick "Bridge P1" from the list.

6. Observation Date: type 01/01/2000.

7. Question Concept: type "BRIDGE ctx C18000004" and pick it from the list.

8. Leave the Date answer empty (the generated value is empty).

9. Click Save Observation.

10. Read the messages on the page.

**Expected result**

OpenMRS refuses to save the observation and shows "Cannot be empty or null" at the Date answer. Reason: the concept is a Date, so the date answer is the required value (DMN inputs: isObsGroup = False, conceptDatatype = Date).

**Supporting evidence:** database: no new observation is stored.

**Actual result**

OpenMRS refused to save the observation with: "error.noValue".

**Verdict:** PASS (decision MATCH, workflow EXPECTED REJECTION).

#### TC-OM-41 OVR.R5 - Obs Value Required By Datatype, rule 5

**DMN rule**

Obs Value Required By Datatype, R5: Is Obs Group = false AND Concept Datatype = "Numeric" -\> requiredValueColumn = "value_numeric"

**Database**

DB-P08 = openmrs_rep00_b1x_pool08.db

**Input (precondition)**

obs_id=35000011. Observation of person P1, concept "BRIDGE ctx C19000005" (datatype Numeric), date 2000-01-01, value empty. Concept ranges: . DMN inputs: isObsGroup = False, conceptDatatype = Numeric.

**Context data**

-

**Entry point (steps)**

1. \[setup\] Session for database P08: OpenMRS is stopped, the database is restored from the P08 snapshot, OpenMRS is started.

2. Open the OpenMRS login page, enter the administrator user name and password, click Log In (once per session).

3. Click Administration, then Search Index (Maintenance), then Rebuild Search Index; wait for "Completed" (once per session; the search boxes need the names of the loaded records).

4. Click Administration, then Manage Observations, then Add Observation.

5. Person: type "Bridge P1" and pick "Bridge P1" from the list.

6. Observation Date: type 01/01/2000.

7. Question Concept: type "BRIDGE ctx C19000005" and pick it from the list.

8. Leave the Numeric answer empty (the generated value is empty).

9. Click Save Observation.

10. Read the messages on the page.

**Expected result**

OpenMRS refuses to save the observation and shows "Cannot be empty or null" at the Numeric answer. Reason: the concept is Numeric, so the numeric answer is the required value (DMN inputs: isObsGroup = False, conceptDatatype = Numeric).

**Supporting evidence:** database: no new observation is stored.

**Actual result**

OpenMRS refused to save the observation with: "error.noValue" \| "Cannot be empty or null".

**Verdict:** PASS (decision MATCH, workflow EXPECTED REJECTION).

#### TC-OM-42 OVR.R6 - Obs Value Required By Datatype, rule 6

**DMN rule**

Obs Value Required By Datatype, R6: Is Obs Group = false AND Concept Datatype = "Text" -\> requiredValueColumn = "value_text"

**Database**

DB-P09 = openmrs_rep00_b1x_pool09.db

**Input (precondition)**

obs_id=35000011. Observation of person P1, concept "BRIDGE ctx C20000006" (datatype Text), date 2000-01-01, value empty. DMN inputs: isObsGroup = False, conceptDatatype = Text.

**Context data**

-

**Entry point (steps)**

1. \[setup\] Session for database P09: OpenMRS is stopped, the database is restored from the P09 snapshot, OpenMRS is started.

2. Open the OpenMRS login page, enter the administrator user name and password, click Log In (once per session).

3. Click Administration, then Search Index (Maintenance), then Rebuild Search Index; wait for "Completed" (once per session; the search boxes need the names of the loaded records).

4. Click Administration, then Manage Observations, then Add Observation.

5. Person: type "Bridge P1" and pick "Bridge P1" from the list.

6. Observation Date: type 01/01/2000.

7. Question Concept: type "BRIDGE ctx C20000006" and pick it from the list.

8. Leave the Text answer empty (the generated value is empty).

9. Click Save Observation.

10. Read the messages on the page.

**Expected result**

OpenMRS refuses to save the observation and shows "Cannot be empty or null" at the Text answer. Reason: the concept is Text, so the text answer is the required value (DMN inputs: isObsGroup = False, conceptDatatype = Text).

**Supporting evidence:** database: no new observation is stored.

**Actual result**

OpenMRS saved the observation.

**Verdict:** FAIL (decision MISMATCH, workflow SUCCESS).

### Numeric Precision Validity (NPV)

#### TC-OM-43 NPV.R1 - Numeric Precision Validity, rule 1

**DMN rule**

Numeric Precision Validity, R1: Allow Decimal = true -\> precisionValid = true, reasonCode = "decimalAllowed"

**Database**

DB-P08 = openmrs_rep00_b1x_pool08.db

**Input (precondition)**

concept_id=50000002. Observation of person P1, concept "BRIDGE ctx C50000002" (datatype Numeric), date 2000-01-01, value 1.5. Concept ranges: allow_decimal 1. DMN inputs: allowDecimal = 1.

**Context data**

-

**Entry point (steps)**

1. \[setup\] Session for database P08: OpenMRS is stopped, the database is restored from the P08 snapshot, OpenMRS is started.

2. Open the OpenMRS login page, enter the administrator user name and password, click Log In (once per session).

3. Click Administration, then Search Index (Maintenance), then Rebuild Search Index; wait for "Completed" (once per session; the search boxes need the names of the loaded records).

4. Click Administration, then Manage Observations, then Add Observation.

5. Person: type "Bridge P1" and pick "Bridge P1" from the list.

6. Observation Date: type 01/01/2000.

7. Question Concept: type "BRIDGE ctx C50000002" and pick it from the list.

8. Numeric Answer: type 1.5.

9. Click Save Observation.

10. Read the messages on the page.

**Expected result**

No "Assigning decimal value to numeric concept with "Allowed decimal" property set to false is not allowed." message. Reason: the concept allows decimal values (DMN inputs: allowDecimal = 1).

**Supporting evidence:** OpenMRS writes no log line for this check; the database rows of the record are recorded before and after the Save.

**Actual result**

OpenMRS saved the observation; no message of this rule was shown.

**Verdict:** PASS (decision MATCH, workflow SUCCESS).

### Numeric Absolute Range Validity (NAR)

#### TC-OM-44 NAR.R1 - Numeric Absolute Range Validity, rule 1

**DMN rule**

Numeric Absolute Range Validity, R1: Hi Absolute Set = true AND Value Numeric \> hiAbsolute -\> absoluteRangeValid = false, reasonCode = "error.value.outOfRange.high"

**Database**

DB-P42 = openmrs_rep00_b1x_pool42.db

**Input (precondition)**

obs_id=28000002. Observation of person P15000001, concept "BRIDGE ctx C15000001" (datatype Numeric), date 2000-01-01, value 28. Concept ranges: hi_absolute 1.0. DMN inputs: hiAbsolute = 1.0, hiAbsoluteSet = True, valueNumeric = 28.0, lowAbsolute = None, lowAbsoluteSet = False.

**Context data**

-

**Entry point (steps)**

1. \[setup\] Session for database P42: OpenMRS is stopped, the database is restored from the P42 snapshot, OpenMRS is started.

2. Open the OpenMRS login page, enter the administrator user name and password, click Log In (once per session).

3. Click Administration, then Search Index (Maintenance), then Rebuild Search Index; wait for "Completed" (once per session; the search boxes need the names of the loaded records).

4. Click Administration, then Manage Observations, then Add Observation.

5. Person: type "Bridge P15000001" and pick "Bridge P15000001" from the list.

6. Observation Date: type 01/01/2000.

7. Question Concept: type "BRIDGE ctx C15000001" and pick it from the list.

8. Numeric Answer: type 28.

9. Click Save Observation.

10. Read the messages on the page.

**Expected result**

OpenMRS refuses to save the observation and shows "The entered value is higher than the maximum expected value". Reason: the value is above the absolute high limit of the concept (DMN inputs: hiAbsolute = 1.0, hiAbsoluteSet = True, valueNumeric = 28.0, lowAbsolute = None, lowAbsoluteSet = False).

**Supporting evidence:** database: no new observation is stored.

**Actual result**

OpenMRS refused to save the observation with: "The entered value is higher than the maximum expected value 1".

**Verdict:** PASS (decision MATCH, workflow EXPECTED REJECTION).

#### TC-OM-45 NAR.R2 - Numeric Absolute Range Validity, rule 2

**DMN rule**

Numeric Absolute Range Validity, R2: Low Absolute Set = true AND Value Numeric \< lowAbsolute -\> absoluteRangeValid = false, reasonCode = "error.value.outOfRange.low"

**Database**

DB-P52 = openmrs_rep00_b1x_pool52.db

**Input (precondition)**

obs_id=30000004. Observation of person P17000001, concept "BRIDGE ctx C17000001" (datatype Numeric), date 2000-01-01, value -39. Concept ranges: hi_absolute 1.0, low_absolute 1.0. DMN inputs: hiAbsolute = 1.0, hiAbsoluteSet = True, valueNumeric = -39.0, lowAbsolute = 1.0, lowAbsoluteSet = True.

**Context data**

-

**Entry point (steps)**

1. \[setup\] Session for database P52: OpenMRS is stopped, the database is restored from the P52 snapshot, OpenMRS is started.

2. Open the OpenMRS login page, enter the administrator user name and password, click Log In (once per session).

3. Click Administration, then Search Index (Maintenance), then Rebuild Search Index; wait for "Completed" (once per session; the search boxes need the names of the loaded records).

4. Click Administration, then Manage Observations, then Add Observation.

5. Person: type "Bridge P17000001" and pick "Bridge P17000001" from the list.

6. Observation Date: type 01/01/2000.

7. Question Concept: type "BRIDGE ctx C17000001" and pick it from the list.

8. Numeric Answer: type -39.

9. Click Save Observation.

10. Read the messages on the page.

**Expected result**

OpenMRS refuses to save the observation and shows "The entered value is lower than the minimum expected value". Reason: the value is below the absolute low limit of the concept (DMN inputs: hiAbsolute = 1.0, hiAbsoluteSet = True, valueNumeric = -39.0, lowAbsolute = 1.0, lowAbsoluteSet = True).

**Supporting evidence:** database: no new observation is stored.

**Actual result**

OpenMRS refused to save the observation with: "The entered value is lower than the minimum expected value 1".

**Verdict:** PASS (decision MATCH, workflow EXPECTED REJECTION).

#### TC-OM-46 NAR.R3 - Numeric Absolute Range Validity, rule 3

**DMN rule**

Numeric Absolute Range Validity, R3: true (default row) -\> absoluteRangeValid = true, reasonCode = "withinRange"

**Database**

DB-P08 = openmrs_rep00_b1x_pool08.db

**Input (precondition)**

obs_id=28000002. Observation of person P15000001, concept "BRIDGE ctx C15000001" (datatype Numeric), date 2000-01-01, value 1. Concept ranges: hi_absolute 1.0. DMN inputs: hiAbsolute = 1.0, hiAbsoluteSet = True, valueNumeric = 1.0, lowAbsolute = None, lowAbsoluteSet = False.

**Context data**

-

**Entry point (steps)**

1. \[setup\] Session for database P08: OpenMRS is stopped, the database is restored from the P08 snapshot, OpenMRS is started.

2. Open the OpenMRS login page, enter the administrator user name and password, click Log In (once per session).

3. Click Administration, then Search Index (Maintenance), then Rebuild Search Index; wait for "Completed" (once per session; the search boxes need the names of the loaded records).

4. Click Administration, then Manage Observations, then Add Observation.

5. Person: type "Bridge P15000001" and pick "Bridge P15000001" from the list.

6. Observation Date: type 01/01/2000.

7. Question Concept: type "BRIDGE ctx C15000001" and pick it from the list.

8. Numeric Answer: type 1.

9. Click Save Observation.

10. Read the messages on the page.

**Expected result**

No "The entered value is higher than the maximum expected value", "The entered value is lower than the minimum expected value" message. Reason: the value is not above the absolute high limit (and there is no low limit) (DMN inputs: hiAbsolute = 1.0, hiAbsoluteSet = True, valueNumeric = 1.0, lowAbsolute = None, lowAbsoluteSet = False).

**Supporting evidence:** OpenMRS writes no log line for this check; the database rows of the record are recorded before and after the Save.

**Actual result**

OpenMRS saved the observation; no message of this rule was shown.

**Verdict:** PASS (decision MATCH, workflow SUCCESS).

### Numeric Interpretation Classification (NIC)

#### TC-OM-47 NIC.R1 - Numeric Interpretation Classification, rule 1

**DMN rule**

Numeric Interpretation Classification, R1: Value Numeric \>= hiCritical -\> interpretation = "CRITICALLY_HIGH"

**Database**

DB-P08 = openmrs_rep00_b1x_pool08.db

**Input (precondition)**

obs_id=31000005. Observation of person P18000001, concept "BRIDGE ctx C18000001" (datatype Numeric), date 2000-01-01, value 1. Concept ranges: hi_critical 1.0. DMN inputs: hiCritical = 1.0, valueNumeric = 1.0, hiNormal = None, lowCritical = None, lowNormal = None.

**Context data**

-

**Entry point (steps)**

1. \[setup\] Session for database P08: OpenMRS is stopped, the database is restored from the P08 snapshot, OpenMRS is started.

2. Open the OpenMRS login page, enter the administrator user name and password, click Log In (once per session).

3. Click Administration, then Search Index (Maintenance), then Rebuild Search Index; wait for "Completed" (once per session; the search boxes need the names of the loaded records).

4. Click Administration, then Manage Observations, then Add Observation.

5. Person: type "Bridge P18000001" and pick "Bridge P18000001" from the list.

6. Observation Date: type 01/01/2000.

7. Question Concept: type "BRIDGE ctx C18000001" and pick it from the list.

8. Numeric Answer: type 1.

9. Click Save Observation.

10. Read the messages on the page.

**Expected result**

OpenMRS saves the observation ("Observation saved"); the new observation is stored with interpretation CRITICALLY_HIGH. Reason: the value is at or above the critical high limit (DMN inputs: hiCritical = 1.0, valueNumeric = 1.0, hiNormal = None, lowCritical = None, lowNormal = None).

**Supporting evidence:** database: the new observation is stored with interpretation CRITICALLY_HIGH.

**Actual result**

OpenMRS saved the observation (stored interpretation = CRITICALLY_HIGH); no message of this rule was shown.

**Verdict:** PASS (decision MATCH, workflow SUCCESS).

#### TC-OM-48 NIC.R2 - Numeric Interpretation Classification, rule 2

**DMN rule**

Numeric Interpretation Classification, R2: Value Numeric \> hiNormal -\> interpretation = "HIGH"

**Database**

DB-P12 = openmrs_rep00_b1x_pool12.db

**Input (precondition)**

obs_id=32000006. Observation of person P19000001, concept "BRIDGE ctx C19000001" (datatype Numeric), date 2000-01-01, value 0. Concept ranges: hi_critical 1.0, hi_normal -2.0. DMN inputs: hiCritical = 1.0, valueNumeric = 0.0, hiNormal = -2.0, lowCritical = None, lowNormal = None.

**Context data**

-

**Entry point (steps)**

1. \[setup\] Session for database P12: OpenMRS is stopped, the database is restored from the P12 snapshot, OpenMRS is started.

2. Open the OpenMRS login page, enter the administrator user name and password, click Log In (once per session).

3. Click Administration, then Search Index (Maintenance), then Rebuild Search Index; wait for "Completed" (once per session; the search boxes need the names of the loaded records).

4. Click Administration, then Manage Observations, then Add Observation.

5. Person: type "Bridge P19000001" and pick "Bridge P19000001" from the list.

6. Observation Date: type 01/01/2000.

7. Question Concept: type "BRIDGE ctx C19000001" and pick it from the list.

8. Numeric Answer: type 0.

9. Click Save Observation.

10. Read the messages on the page.

**Expected result**

OpenMRS saves the observation ("Observation saved"); the new observation is stored with interpretation HIGH. Reason: the value is above the normal high limit and below the critical high limit (DMN inputs: hiCritical = 1.0, valueNumeric = 0.0, hiNormal = -2.0, lowCritical = None, lowNormal = None).

**Supporting evidence:** database: the new observation is stored with interpretation HIGH.

**Actual result**

OpenMRS saved the observation (stored interpretation = HIGH); no message of this rule was shown.

**Verdict:** PASS (decision MATCH, workflow SUCCESS).

#### TC-OM-49 NIC.R3 - Numeric Interpretation Classification, rule 3

**DMN rule**

Numeric Interpretation Classification, R3: Value Numeric \<= lowCritical -\> interpretation = "CRITICALLY_LOW"

**Database**

DB-P08 = openmrs_rep00_b1x_pool08.db

**Input (precondition)**

obs_id=33000007. Observation of person P20000001, concept "BRIDGE ctx C20000001" (datatype Numeric), date 2000-01-01, value -3. Concept ranges: hi_critical 1.0, hi_normal 1.0, low_critical 1.0. DMN inputs: hiCritical = 1.0, valueNumeric = -3.0, hiNormal = 1.0, lowCritical = 1.0, lowNormal = None.

**Context data**

-
**Entry point (steps)**

1. \[setup\] Session for database P08: OpenMRS is stopped, the database is restored from the P08 snapshot, OpenMRS is started.

2. Open the OpenMRS login page, enter the administrator user name and password, click Log In (once per session).

3. Click Administration, then Search Index (Maintenance), then Rebuild Search Index; wait for "Completed" (once per session; the search boxes need the names of the loaded records).

4. Click Administration, then Manage Observations, then Add Observation.

5. Person: type "Bridge P20000001" and pick "Bridge P20000001" from the list.

6. Observation Date: type 01/01/2000.

7. Question Concept: type "BRIDGE ctx C20000001" and pick it from the list.

8. Numeric Answer: type -3.

9. Click Save Observation.

10. Read the messages on the page.

**Expected result**

OpenMRS saves the observation ("Observation saved"); the new observation is stored with interpretation CRITICALLY_LOW. Reason: the value is at or below the critical low limit (DMN inputs: hiCritical = 1.0, valueNumeric = -3.0, hiNormal = 1.0, lowCritical = 1.0, lowNormal = None).

**Supporting evidence:** database: the new observation is stored with interpretation CRITICALLY_LOW.

**Actual result**

OpenMRS saved the observation (stored interpretation = CRITICALLY_LOW); no message of this rule was shown.

**Verdict:** PASS (decision MATCH, workflow SUCCESS).

#### TC-OM-50 NIC.R4 - Numeric Interpretation Classification, rule 4

**DMN rule**

Numeric Interpretation Classification, R4: Value Numeric \< lowNormal -\> interpretation = "LOW"

**Database**

DB-P41 = openmrs_rep00_b1x_pool41.db

**Input (precondition)**

obs_id=34000008. Observation of person P21000001, concept "BRIDGE ctx C21000001" (datatype Numeric), date 2000-01-01, value 1. Concept ranges: hi_critical 2.0, hi_normal 1.0, low_critical 0.0, low_normal 2.0. DMN inputs: hiCritical = 2.0, valueNumeric = 1.0, hiNormal = 1.0, lowCritical = 0.0, lowNormal = 2.0.

**Context data**

-

**Entry point (steps)**

1. \[setup\] Session for database P41: OpenMRS is stopped, the database is restored from the P41 snapshot, OpenMRS is started.

2. Open the OpenMRS login page, enter the administrator user name and password, click Log In (once per session).

3. Click Administration, then Search Index (Maintenance), then Rebuild Search Index; wait for "Completed" (once per session; the search boxes need the names of the loaded records).

4. Click Administration, then Manage Observations, then Add Observation.

5. Person: type "Bridge P21000001" and pick "Bridge P21000001" from the list.

6. Observation Date: type 01/01/2000.

7. Question Concept: type "BRIDGE ctx C21000001" and pick it from the list.

8. Numeric Answer: type 1.

9. Click Save Observation.

10. Read the messages on the page.

**Expected result**

OpenMRS saves the observation ("Observation saved"); the new observation is stored with interpretation LOW. Reason: the value is below the normal low limit and above the critical low limit (DMN inputs: hiCritical = 2.0, valueNumeric = 1.0, hiNormal = 1.0, lowCritical = 0.0, lowNormal = 2.0).

**Supporting evidence:** database: the new observation is stored with interpretation LOW.

**Actual result**

OpenMRS saved the observation (stored interpretation = LOW); no message of this rule was shown.

**Verdict:** PASS (decision MATCH, workflow SUCCESS).

#### TC-OM-51 NIC.R5 - Numeric Interpretation Classification, rule 5

**DMN rule**

Numeric Interpretation Classification, R5: true (default row) -\> interpretation = "NORMAL"

**Database**

DB-P08 = openmrs_rep00_b1x_pool08.db

**Input (precondition)**

obs_id=28000002. Observation of person P15000001, concept "BRIDGE ctx C15000001" (datatype Numeric), date 2000-01-01, value 1. Concept ranges: hi_absolute 1.0. DMN inputs: hiCritical = None, valueNumeric = 1.0, hiNormal = None, lowCritical = None, lowNormal = None.

**Context data**

-

**Entry point (steps)**

1. \[setup\] Session for database P08: OpenMRS is stopped, the database is restored from the P08 snapshot, OpenMRS is started.

2. Open the OpenMRS login page, enter the administrator user name and password, click Log In (once per session).

3. Click Administration, then Search Index (Maintenance), then Rebuild Search Index; wait for "Completed" (once per session; the search boxes need the names of the loaded records).

4. Click Administration, then Manage Observations, then Add Observation.

5. Person: type "Bridge P15000001" and pick "Bridge P15000001" from the list.

6. Observation Date: type 01/01/2000.

7. Question Concept: type "BRIDGE ctx C15000001" and pick it from the list.

8. Numeric Answer: type 1.

9. Click Save Observation.

10. Read the messages on the page.

**Expected result**

OpenMRS saves the observation ("Observation saved"); the new observation is stored with interpretation NORMAL. Reason: the value is outside every critical and normal limit that is set (DMN inputs: hiCritical = None, valueNumeric = 1.0, hiNormal = None, lowCritical = None, lowNormal = None).

**Supporting evidence:** database: the new observation is stored with interpretation NORMAL.

**Actual result**

OpenMRS saved the observation (stored interpretation = NORMAL); no message of this rule was shown.

**Verdict:** PASS (decision MATCH, workflow SUCCESS).

### Order Scheduled Date Urgency Consistency (OSU)

#### TC-OM-52 OSU.R1 - Order Scheduled Date Urgency Consistency, rule 1

**DMN rule**

Order Scheduled Date Urgency Consistency, R1: Scheduled Date Set = true AND Urgency = "ON_SCHEDULED_DATE" -\> scheduledDateUrgencyValid = true, reasonCode = "none"

**Database**

DB-P42 = openmrs_rep00_b1x_pool42.db

**Input (precondition)**

order_id=29000002. Order 29000002 of patient P29000001: urgency ON_SCHEDULED_DATE, scheduled date the test day +1 (2026-12-17). DMN inputs: scheduledDateSet = True, urgency = ON_SCHEDULED_DATE.

**Context data**

Front end: OpenMRS REST API (the legacy UI has no order screen; user decision 2026-12-16).

The order is sent with POST /encounter, the order inside the encounter (POST /order fails, defect D1 of the REST acceptance tests).



**Entry point (steps)**

1. \[setup\] Session for database P42: OpenMRS is stopped, the database is restored from the P42 snapshot, OpenMRS is started.

2. Every request is sent as the administrator user (HTTP basic authentication).

3. \[API, context\] GET /ws/rest/v1/caresetting and /ordertype: take care setting "Outpatient" and order type "Test Order".

4. \[API, context\] POST /ws/rest/v1/person and /provider (the orderer), POST /encountertype.

5. \[API\] POST /ws/rest/v1/encounter for patient P29000002 with one test order: urgency ON_SCHEDULED_DATE, scheduled date the test day +1, action NEW.

6. Read the response: HTTP status and error messages.

**Expected result**

No "Scheduled date should not be set when urgency is not set to on scheduled date", "Scheduled date is required when urgency is set to on scheduled date" message. Reason: the order has a scheduled date and urgency ON_SCHEDULED_DATE (DMN inputs: scheduledDateSet = True, urgency = ON_SCHEDULED_DATE).

**Supporting evidence:** OpenMRS writes no log line for this check; the database rows of the record are recorded before and after the Save.

**Actual result**

OpenMRS saved the order; no message of this rule was shown.

**Verdict:** PASS (decision MATCH, workflow SUCCESS).

#### TC-OM-53 OSU.R2 - Order Scheduled Date Urgency Consistency, rule 2

**DMN rule**

Order Scheduled Date Urgency Consistency, R2: Scheduled Date Set = true AND Urgency != "ON_SCHEDULED_DATE" -\> scheduledDateUrgencyValid = false, reasonCode = "Order.error.urgencyNotOnScheduledDate"

**Database**

DB-P08 = openmrs_rep00_b1x_pool08.db

**Input (precondition)**

order_id=28000001. Order 28000001 of patient P28000001: urgency ROUTINE, scheduled date the test day +1 (2026-12-17). DMN inputs: scheduledDateSet = True, urgency = 1.

**Context data**

Front end: OpenMRS REST API (the legacy UI has no order screen; user decision 2026-12-16).

The order is sent with POST /encounter, the order inside the encounter (POST /order fails, defect D1 of the REST acceptance tests).



Generated urgency "1" is written as ROUTINE (format conversion F7): OpenMRS knows only ROUTINE, STAT and ON_SCHEDULED_DATE; ROUTINE keeps the condition "not ON_SCHEDULED_DATE".

**Entry point (steps)**

1. \[setup\] Session for database P08: OpenMRS is stopped, the database is restored from the P08 snapshot, OpenMRS is started.

2. Every request is sent as the administrator user (HTTP basic authentication).

3. \[API, context\] GET /ws/rest/v1/caresetting and /ordertype: take care setting "Outpatient" and order type "Test Order".

4. \[API, context\] POST /ws/rest/v1/person and /provider (the orderer), POST /encountertype.

5. \[API\] POST /ws/rest/v1/encounter for patient P28000001 with one test order: urgency ROUTINE, scheduled date the test day +1, action NEW.

6. Read the response: HTTP status and error messages.

**Expected result**

OpenMRS refuses to save the order and shows "Scheduled date should not be set when urgency is not set to on scheduled date". Reason: the order has a scheduled date but its urgency is not ON_SCHEDULED_DATE (DMN inputs: scheduledDateSet = True, urgency = 1).

**Supporting evidence:** database: the order rows are unchanged (the save is refused).

**Actual result**

OpenMRS refused to save the order with: "Scheduled date should not be set when urgency is not set to on scheduled date" \| "Invalid Submission".

**Verdict:** PASS (decision MATCH, workflow EXPECTED REJECTION).

#### TC-OM-54 OSU.R3 - Order Scheduled Date Urgency Consistency, rule 3

**DMN rule**

Order Scheduled Date Urgency Consistency, R3: Scheduled Date Set = false AND Urgency = "ON_SCHEDULED_DATE" -\> scheduledDateUrgencyValid = false, reasonCode = "Order.error.scheduledDateNullForOnScheduledDateUrgency"

**Database**

DB-P46 = openmrs_rep00_b1x_pool46.db

**Input (precondition)**

order_id=30000003. Order 30000003 of patient P30000001: urgency ON_SCHEDULED_DATE, scheduled date none. DMN inputs: scheduledDateSet = False, urgency = ON_SCHEDULED_DATE.

**Context data**

Front end: OpenMRS REST API (the legacy UI has no order screen; user decision 2026-12-16).

The order is sent with POST /encounter, the order inside the encounter (POST /order fails, defect D1 of the REST acceptance tests).



**Entry point (steps)**

1. \[setup\] Session for database P46: OpenMRS is stopped, the database is restored from the P46 snapshot, OpenMRS is started.

2. Every request is sent as the administrator user (HTTP basic authentication).

3. \[API, context\] GET /ws/rest/v1/caresetting and /ordertype: take care setting "Outpatient" and order type "Test Order".

4. \[API, context\] POST /ws/rest/v1/person and /provider (the orderer), POST /encountertype.

5. \[API\] POST /ws/rest/v1/encounter for patient P30000003 with one test order: urgency ON_SCHEDULED_DATE, scheduled date none, action NEW.

6. Read the response: HTTP status and error messages.

**Expected result**

OpenMRS refuses to save the order and shows "Scheduled date is required when urgency is set to on scheduled date". Reason: the order has urgency ON_SCHEDULED_DATE but no scheduled date (DMN inputs: scheduledDateSet = False, urgency = ON_SCHEDULED_DATE).

**Supporting evidence:** database: the order rows are unchanged (the save is refused).

**Actual result**

OpenMRS refused to save the order with: "Scheduled date is required when urgency is set to on scheduled date" \| "Invalid Submission".

**Verdict:** PASS (decision MATCH, workflow EXPECTED REJECTION).

#### TC-OM-55 OSU.R4 - Order Scheduled Date Urgency Consistency, rule 4

**DMN rule**

Order Scheduled Date Urgency Consistency, R4: Scheduled Date Set = false AND Urgency != "ON_SCHEDULED_DATE" -\> scheduledDateUrgencyValid = true, reasonCode = "none"

**Database**

DB-P49 = openmrs_rep00_b1x_pool49.db

**Input (precondition)**

order_id=31000004. Order 31000004 of patient P31000001: urgency ROUTINE, scheduled date none. DMN inputs: scheduledDateSet = False, urgency = 1.

**Context data**

Front end: OpenMRS REST API (the legacy UI has no order screen; user decision 2026-12-16).

The order is sent with POST /encounter, the order inside the encounter (POST /order fails, defect D1 of the REST acceptance tests).



Generated urgency "1" is written as ROUTINE (format conversion F7): OpenMRS knows only ROUTINE, STAT and ON_SCHEDULED_DATE; ROUTINE keeps the condition "not ON_SCHEDULED_DATE".

**Entry point (steps)**

1. \[setup\] Session for database P49: OpenMRS is stopped, the database is restored from the P49 snapshot, OpenMRS is started.

2. Every request is sent as the administrator user (HTTP basic authentication).

3. \[API, context\] GET /ws/rest/v1/caresetting and /ordertype: take care setting "Outpatient" and order type "Test Order".

4. \[API, context\] POST /ws/rest/v1/person and /provider (the orderer), POST /encountertype.

5. \[API\] POST /ws/rest/v1/encounter for patient P31000004 with one test order: urgency ROUTINE, scheduled date none, action NEW.

6. Read the response: HTTP status and error messages.

**Expected result**

No "Scheduled date should not be set when urgency is not set to on scheduled date", "Scheduled date is required when urgency is set to on scheduled date" message. Reason: the order has no scheduled date and its urgency is not ON_SCHEDULED_DATE (DMN inputs: scheduledDateSet = False, urgency = 1).

**Supporting evidence:** OpenMRS writes no log line for this check; the database rows of the record are recorded before and after the Save.

**Actual result**

OpenMRS saved the order; no message of this rule was shown.

**Verdict:** PASS (decision MATCH, workflow SUCCESS).



## 4. Results

Expected is the result OpenMRS must show if it applies the rule as the validator does; observed is what it showed. Every case was verified by the validator on its database; the full steps and evidence are in section 3.

| **Test case** | **Rule** | **DB** | **Expected**                                                                                                                                                                        | **Observed**                                                                                                                                                                                                                                                   | **Verdict**  |
|---------------|----------|--------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------|
| TC-OM-01      | BDV.R1   | P08    | OpenMRS refuses to save the person and shows "Cannot be a date in the future".                                                                                                      | OpenMRS refused to save the person with: "Cannot be a date in the future".                                                                                                                                                                                     | PASS         |
| TC-OM-02      | DRC.R1   | P52    | No "Either cause of death or cause of death non coded should be set. Not both.", "Cause of Death or Cause of Death (non coded) is required for people marked as deceased." message. | OpenMRS saved the person; no message of this rule was shown.                                                                                                                                                                                                   | PASS         |
| TC-OM-03      | DRC.R2   | P08    | OpenMRS refuses to save the person and shows "Either cause of death or cause of death non coded should be set. Not both.".                                                          | OpenMRS refused to save the person with: "Either cause of death or cause of death non coded should be set. Not both.".                                                                                                                                         | PASS         |
| TC-OM-04      | DRC.R3   | P08    | OpenMRS refuses to save the person and shows "Cause of Death or Cause of Death (non coded) is required for people marked as deceased.".                                             | OpenMRS refused to save the person with: "Cause of Death or Cause of Death (non coded) is required for people marked as deceased.".                                                                                                                            | PASS         |
| TC-OM-05      | DRC.R4   | P46    | No "Either cause of death or cause of death non coded should be set. Not both.", "Cause of Death or Cause of Death (non coded) is required for people marked as deceased." message. | OpenMRS saved the person; no message of this rule was shown.                                                                                                                                                                                                   | PASS         |
| TC-OM-06      | DRC.R5   | P52    | No "Either cause of death or cause of death non coded should be set. Not both.", "Cause of Death or Cause of Death (non coded) is required for people marked as deceased." message. | OpenMRS saved the person; no message of this rule was shown.                                                                                                                                                                                                   | PASS         |
| TC-OM-07      | PIR.R1   | P08    | No "Select a preferred identifier" message.                                                                                                                                         | OpenMRS saved the patient; no message of this rule was shown.                                                                                                                                                                                                  | PASS         |
| TC-OM-08      | PIR.R2   | P08    | OpenMRS saves the patient ("Observation saved"); OpenMRS saves the patient and stores the identifier as preferred.                                                                  | OpenMRS saved the patient (stored preferred = 1); no message of this rule was shown.                                                                                                                                                                           | PASS         |
| TC-OM-09      | PIR.R3   | P08    | OpenMRS refuses to save the patient and shows "Select a preferred identifier".                                                                                                      | OpenMRS refused to save the patient with: "Select a preferred identifier".                                                                                                                                                                                     | PASS         |
| TC-OM-10      | ILR.R1   | P08    | No "Identifier Location cannot be null for X" message.                                                                                                                              | OpenMRS saved the patient; no message of this rule was shown.                                                                                                                                                                                                  | PASS         |
| TC-OM-11      | ILR.R2   | P46    | OpenMRS refuses to save the patient and shows "Identifier Location cannot be null for X".                                                                                           | OpenMRS refused to save the patient with: "Identifier Location cannot be null for X".                                                                                                                                                                          | PASS         |
| TC-OM-12      | ILR.R3   | P46    | No "Identifier Location cannot be null for X" message.                                                                                                                              | OpenMRS saved the patient; no message of this rule was shown.                                                                                                                                                                                                  | PASS         |
| TC-OM-13      | IUC.R1   | P08    | No "Identifier X already in use by another patient", "Identifier X already in use by this patient" message.                                                                         | OpenMRS saved the patient; no message of this rule was shown.                                                                                                                                                                                                  | PASS         |

| TC-OM-15      | IUC.R3   | P08    | OpenMRS refuses to save the patient and shows "Identifier X already in use by this patient" or "Identifier X already in use by another patient".                                    | OpenMRS refused to save the patient with: "Identifier X already in use by another patient".                                                                                                                                                                    | PASS         |

| TC-OM-17      | IFV.R2   | P41    | OpenMRS refuses to save the patient and shows "Identifier "" does not match" or "Identifier cannot be null or blank".                                                               | OpenMRS refused to save the patient with: "Identifier cannot be null or blank".                                                                                                                                                                                | PASS         |
| TC-OM-18      | IFV.R3   | P08    | No "Identifier "abc" does not match", "Identifier cannot be null or blank" message.                                                                                                 | OpenMRS saved the patient; no message of this rule was shown.                                                                                                                                                                                                  | PASS         |
| TC-OM-19      | IFV.R4   | P08    | No "Identifier "X" does not match", "Identifier cannot be null or blank" message.                                                                                                   | OpenMRS saved the patient; no message of this rule was shown.                                                                                                                                                                                                  | PASS         |
| TC-OM-20      | PSD.R1   | P42    | OpenMRS refuses to save the program enrolment and shows "End date can't be before start date for a patient state".                                                                  | OpenMRS refused to save the program enrolment with: "A javascript error has occurred: ... failed to validate with reason: states: End date can't be before start date for a patient state".                                                                    | PASS         |
| TC-OM-21      | PSD.R2   | P52    | OpenMRS refuses to save the program enrolment and shows "End date can't be before start date for a patient state".                                                                  | OpenMRS refused to save the program enrolment with: "A javascript error has occurred: ... failed to validate with reason: states: End date can't be before start date for a patient state".                                                                    | PASS         |
| TC-OM-22      | PSD.R3   | P08    | No "End date can't be before start date for a patient state" message.                                                                                                               | OpenMRS saved the program enrolment; no message of this rule was shown.                                                                                                                                                                                        | PASS         |
| TC-OM-23      | PSD.R4   | P12    | No "End date can't be before start date for a patient state" message.                                                                                                               | OpenMRS saved the program enrolment; no message of this rule was shown.                                                                                                                                                                                        | PASS         |
| TC-OM-24      | CLP.R1   | P08    | OpenMRS refuses to save the concept and shows "Only one preferred name is allowed for each locale".                                                                                 | OpenMRS refused to save the concept with: "Only one preferred name is allowed for each locale".                                                                                                                                                                | PASS         |
| TC-OM-25      | CLP.R2   | P08    | No "Only one preferred name is allowed for each locale" message.                                                                                                                    | OpenMRS saved the concept; no message of this rule was shown.                                                                                                                                                                                                  | PASS         |
| TC-OM-26      | CFU.R1   | P08    | OpenMRS refuses to save the concept and shows "Only one fully specifies name is allowed for each locale".                                                                           | OpenMRS refused to save the concept with: "Only one fully specifies name is allowed for each locale".                                                                                                                                                          | PASS         |
| TC-OM-27      | CFU.R2   | P08    | No "Only one fully specifies name is allowed for each locale" message.                                                                                                              | OpenMRS saved the concept; no message of this rule was shown.                                                                                                                                                                                                  | PASS         |
| TC-OM-28      | CSU.R1   | P08    | OpenMRS refuses to save the concept and shows "Only one short name is allowed for each locale".                                                                                     | OpenMRS refused to save the concept with: "Only one short name is allowed for each locale".                                                                                                                                                                    | PASS         |
| TC-OM-29      | CSU.R2   | P08    | No "Only one short name is allowed for each locale" message.                                                                                                                        | OpenMRS saved the concept; no message of this rule was shown.                                                                                                                                                                                                  | PASS         |
| TC-OM-30      | CFP.R1   | P08    | No "No fully specified name for this concept", "At least one non-empty name is required" message.                                                                                   | OpenMRS saved the concept; no message of this rule was shown.                                                                                                                                                                                                  | PASS         |
| TC-OM-31      | CFP.R2   | P08    | OpenMRS refuses to save the concept and shows "No fully specified name for this concept" or "At least one non-empty name is required".                                              | OpenMRS refused to save the concept with: "At least one non-empty name is required".                                                                                                                                                                           | PASS         |
| TC-OM-32      | CPN.R1   | P42    | No "An index term cannot be the preferred name", "A short name cannot be the preferred name", "A deleted concept name can't be the preferred name" message.                         | OpenMRS saved the concept; no message of this rule was shown.                                                                                                                                                                                                  | PASS         |
| TC-OM-33      | CPN.R2   | P52    | OpenMRS refuses to save the concept and shows "An index term cannot be the preferred name".                                                                                         | OpenMRS refused to save the concept with: "An index term cannot be the preferred name".                                                                                                                                                                        | PASS         |
| TC-OM-34      | CPN.R3   | P41    | OpenMRS refuses to save the concept and shows "A short name cannot be the preferred name".                                                                                          | OpenMRS refused to save the concept with: "A short name cannot be the preferred name".                                                                                                                                                                         | PASS         |
| TC-OM-35      | CPN.R4   | P08    | OpenMRS refuses to save the concept and shows "A deleted concept name can't be the preferred name".                                                                                 | OpenMRS saved the concept.                                                                                                                                                                                                                                     | FAIL         |
| TC-OM-36      | CPN.R5   | P08    | No "An index term cannot be the preferred name", "A short name cannot be the preferred name", "A deleted concept name can't be the preferred name" message.                         | OpenMRS refused to save the concept with: "Only one preferred name is allowed for each locale".                                                                                                                                                                | PASS         |
| TC-OM-37      | OVR.R1   | P08    | No "Cannot be empty or null" message.                                                                                                                                               | OpenMRS saved the observation; no message of this rule was shown.                                                                                                                                                                                              | PASS         |
| TC-OM-38      | OVR.R2   | P49    | OpenMRS refuses to save the observation and shows "Cannot be empty or null" at the Boolean answer.                                                                                  | OpenMRS refused to save the observation with: "error.noValue" \| "Cannot be empty or null".                                                                                                                                                                    | PASS         |
| TC-OM-39      | OVR.R3   | P52    | OpenMRS refuses to save the observation and shows "Cannot be empty or null" at the Coded answer.                                                                                    | OpenMRS refused to save the observation with: "A javascript error has occurred: Cannot invoke "java.lang.Boolean.booleanValue()" because the return value of "org.openmrs.ConceptName.isPreferred()" is null" \| "error.noValue" \| "Cannot be empty or null". | PASS         |
| TC-OM-40      | OVR.R4   | P41    | OpenMRS refuses to save the observation and shows "Cannot be empty or null" at the Date answer.                                                                                     | OpenMRS refused to save the observation with: "error.noValue".                                                                                                                                                                                                 | PASS         |
| TC-OM-41      | OVR.R5   | P08    | OpenMRS refuses to save the observation and shows "Cannot be empty or null" at the Numeric answer.                                                                                  | OpenMRS refused to save the observation with: "error.noValue" \| "Cannot be empty or null".                                                                                                                                                                    | PASS         |
| TC-OM-42      | OVR.R6   | P09    | OpenMRS refuses to save the observation and shows "Cannot be empty or null" at the Text answer.                                                                                     | OpenMRS saved the observation.                                                                                                                                                                                                                                 | FAIL         |
| TC-OM-43      | NPV.R1   | P08    | No "Assigning decimal value to numeric concept with "Allowed decimal" property set to false is not allowed." message.                                                               | OpenMRS saved the observation; no message of this rule was shown.                                                                                                                                                                                              | PASS         |
| TC-OM-44      | NAR.R1   | P42    | OpenMRS refuses to save the observation and shows "The entered value is higher than the maximum expected value".                                                                    | OpenMRS refused to save the observation with: "The entered value is higher than the maximum expected value 1".                                                                                                                                                 | PASS         |
| TC-OM-45      | NAR.R2   | P52    | OpenMRS refuses to save the observation and shows "The entered value is lower than the minimum expected value".                                                                     | OpenMRS refused to save the observation with: "The entered value is lower than the minimum expected value 1".                                                                                                                                                  | PASS         |
| TC-OM-46      | NAR.R3   | P08    | No "The entered value is higher than the maximum expected value", "The entered value is lower than the minimum expected value" message.                                             | OpenMRS saved the observation; no message of this rule was shown.                                                                                                                                                                                              | PASS         |
| TC-OM-47      | NIC.R1   | P08    | OpenMRS saves the observation ("Observation saved"); the new observation is stored with interpretation CRITICALLY_HIGH.                                                             | OpenMRS saved the observation (stored interpretation = CRITICALLY_HIGH); no message of this rule was shown.                                                                                                                                                    | PASS         |
| TC-OM-48      | NIC.R2   | P12    | OpenMRS saves the observation ("Observation saved"); the new observation is stored with interpretation HIGH.                                                                        | OpenMRS saved the observation (stored interpretation = HIGH); no message of this rule was shown.                                                                                                                                                               | PASS         |
| TC-OM-49      | NIC.R3   | P08    | OpenMRS saves the observation ("Observation saved"); the new observation is stored with interpretation CRITICALLY_LOW.                                                              | OpenMRS saved the observation (stored interpretation = CRITICALLY_LOW); no message of this rule was shown.                                                                                                                                                     | PASS         |
| TC-OM-50      | NIC.R4   | P41    | OpenMRS saves the observation ("Observation saved"); the new observation is stored with interpretation LOW.                                                                         | OpenMRS saved the observation (stored interpretation = LOW); no message of this rule was shown.                                                                                                                                                                | PASS         |
| TC-OM-51      | NIC.R5   | P08    | OpenMRS saves the observation ("Observation saved"); the new observation is stored with interpretation NORMAL.                                                                      | OpenMRS saved the observation (stored interpretation = NORMAL); no message of this rule was shown.                                                                                                                                                             | PASS         |
| TC-OM-52      | OSU.R1   | P42    | No "Scheduled date should not be set when urgency is not set to on scheduled date", "Scheduled date is required when urgency is set to on scheduled date" message.                  | OpenMRS saved the order; no message of this rule was shown.                                                                                                                                                                                                    | PASS         |
| TC-OM-53      | OSU.R2   | P08    | OpenMRS refuses to save the order and shows "Scheduled date should not be set when urgency is not set to on scheduled date".                                                        | OpenMRS refused to save the order with: "Scheduled date should not be set when urgency is not set to on scheduled date" \| "Invalid Submission".                                                                                                               | PASS         |
| TC-OM-54      | OSU.R3   | P46    | OpenMRS refuses to save the order and shows "Scheduled date is required when urgency is set to on scheduled date".                                                                  | OpenMRS refused to save the order with: "Scheduled date is required when urgency is set to on scheduled date" \| "Invalid Submission".                                                                                                                         | PASS         |
| TC-OM-55      | OSU.R4   | P49    | No "Scheduled date should not be set when urgency is not set to on scheduled date", "Scheduled date is required when urgency is set to on scheduled date" message.                  | OpenMRS saved the order; no message of this rule was shown.                                                                                                                                                                                                    | PASS         |

| **Count**                                                      | **Number**                                                                            |
|----------------------------------------------------------------|---------------------------------------------------------------------------------------|
| Rules verified by the validator on the 8 databases             | 53                                                                                    |
| Rules executed                                                 | 53 (53 test cases: 49 through the OpenMRS screens, 4 through the REST API, OSU.R1-R4) |
| Test cases PASS (OpenMRS shows the expected result)            | 51                                                                                    |
| Test cases FAIL (OpenMRS shows another result)                 | 2: TC-OM-35 CPN.R4, TC-OM-42 OVR.R6                                                   |
| Test cases BLOCKED (the rule's check was not reached)          | 0                                                                                     |
| Agreement = PASS / executed test cases                         | 51 / 53 = 96.2%                                                                       |
| Agreement where OpenMRS took a decision = PASS / (PASS + FAIL) | 51 / 53 = 96.2%                                                                       |
| Rules validated (every test case PASS)                         | 51                                                                                    |
