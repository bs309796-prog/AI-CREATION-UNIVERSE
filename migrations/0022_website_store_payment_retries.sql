-- Allow a customer to retry a failed Razorpay payment without creating a new order
-- or releasing the order's stock reservation. Each gateway order remains auditable.
ALTER TABLE website_store_order_payments RENAME TO website_store_order_payments_v1;

CREATE TABLE website_store_order_payments (
 id TEXT PRIMARY KEY,
 project_id TEXT NOT NULL REFERENCES website_cloud_projects(project_id) ON DELETE CASCADE,
 order_id TEXT NOT NULL REFERENCES website_store_orders(id) ON DELETE CASCADE,
 provider TEXT NOT NULL DEFAULT 'razorpay' CHECK(provider IN ('razorpay')),
 payment_method TEXT NOT NULL DEFAULT 'razorpay' CHECK(payment_method IN ('razorpay')),
 gateway_order_id TEXT NOT NULL,
 gateway_payment_id TEXT,
 amount_minor INTEGER NOT NULL CHECK(amount_minor > 0),
 currency TEXT NOT NULL CHECK(length(currency)=3),
 status TEXT NOT NULL DEFAULT 'created' CHECK(status IN ('created','authorized','captured','failed','refunded')),
 attempt_number INTEGER NOT NULL DEFAULT 1 CHECK(attempt_number > 0),
 idempotency_key TEXT NOT NULL,
 failure_code TEXT NOT NULL DEFAULT '',
 failure_description TEXT NOT NULL DEFAULT '',
 created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL,
 UNIQUE(project_id,order_id,attempt_number),
 UNIQUE(project_id,gateway_order_id),
 UNIQUE(project_id,idempotency_key),
 UNIQUE(project_id,gateway_payment_id)
);

INSERT INTO website_store_order_payments
 (id,project_id,order_id,provider,payment_method,gateway_order_id,gateway_payment_id,amount_minor,currency,status,attempt_number,idempotency_key,failure_code,failure_description,created_at,updated_at)
SELECT id,project_id,order_id,provider,payment_method,gateway_order_id,gateway_payment_id,amount_minor,currency,status,1,idempotency_key,failure_code,failure_description,created_at,updated_at
FROM website_store_order_payments_v1;

DROP TABLE website_store_order_payments_v1;

CREATE INDEX IF NOT EXISTS idx_website_store_order_payments_project_status
 ON website_store_order_payments(project_id,status,updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_website_store_order_payments_order_attempt
 ON website_store_order_payments(project_id,order_id,attempt_number DESC);
