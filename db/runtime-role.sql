-- DBA review only. Use a fresh role in a dedicated database with separate table ownership.
CREATE ROLE shop_runtime NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
GRANT USAGE ON SCHEMA public TO shop_runtime;
GRANT SELECT ON staff TO shop_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON "user", session, account, verification TO shop_runtime;
GRANT SELECT, INSERT, UPDATE ON products, variants, content, coupons, preferences, jobs, operations, checkout_requests TO shop_runtime;
GRANT SELECT, INSERT ON orders, order_items, reviews, events, records, redemptions TO shop_runtime;
GRANT UPDATE(status, payment, shipment) ON orders TO shop_runtime;
GRANT UPDATE(approved) ON reviews TO shop_runtime;

GRANT UPDATE(checked_at) ON orders TO shop_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON request_limits TO shop_runtime;
GRANT SELECT, INSERT, UPDATE ON invoice_series TO shop_runtime;
