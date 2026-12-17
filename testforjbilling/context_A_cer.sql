-- CER.R3 on database A. BRIDGE's users have currency NULL and jBilling prices an order in its customer's currency,
-- so a test-side customer carries BRIDGE's currency 1000001 (generated without any exchange row).
BEGIN;
-- A-C21 remove completion rate A-C1 for currency 1000001 (put back right after the check, in run_A.py)
DELETE FROM currency_exchange WHERE entity_id = 0 AND currency_id = 1000001 AND id >= 95000000;
-- A-C22 test-side customer 95000901 of company S, currency 1000001, with a primary contact
INSERT INTO base_user (id, entity_id, deleted, status_id, subscriber_status, language_id, currency_id, user_name, create_datetime, failed_attempts, optlock)
VALUES (95000901, {S}, 0, 1, 9, 1, 1000001, 'test_cer_r3_A', now(), 0, 0);
INSERT INTO customer (id, user_id, invoice_delivery_method_id, exclude_aging, balance_type, optlock) VALUES (95000902, 95000901, 1, 1, 1, 0);
INSERT INTO user_role_map (user_id, role_id) VALUES (95000901, 5);
INSERT INTO contact (id, organization_name, first_name, last_name, email, create_datetime, deleted, optlock, user_id)
VALUES (95000903, 'Test contact', 'Test', 'CER R3', 'cer_r3@example.test', now(), 0, 0, 95000901);
INSERT INTO contact_map (id, contact_id, type_id, table_id, foreign_id, optlock) VALUES (95000904, 95000903, {CTYPE}, 10, 95000901, 0);
COMMIT;
