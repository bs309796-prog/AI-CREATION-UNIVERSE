-- Billing foundation for AI Creation Universe subscriptions and credit packs.
-- Amounts are stored as integer paise. No payment provider credentials or card data are stored here.
CREATE TABLE IF NOT EXISTS subscription_plans (
  code TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  display_order INTEGER NOT NULL DEFAULT 0,
  monthly_amount_paise INTEGER CHECK (monthly_amount_paise IS NULL OR monthly_amount_paise >= 0),
  yearly_amount_paise INTEGER CHECK (yearly_amount_paise IS NULL OR yearly_amount_paise >= 0),
  included_credits INTEGER NOT NULL DEFAULT 0 CHECK (included_credits >= 0),
  entitlements_json TEXT NOT NULL DEFAULT '{}',
  is_active INTEGER NOT NULL DEFAULT 0 CHECK (is_active IN (0, 1)),
  updated_at TEXT NOT NULL
);

INSERT OR IGNORE INTO subscription_plans
  (code, display_name, display_order, monthly_amount_paise, yearly_amount_paise, included_credits, entitlements_json, is_active, updated_at)
VALUES
  ('free', 'Free', 1, 0, 0, 0, '{}', 1, CURRENT_TIMESTAMP),
  ('basic', 'Basic', 2, NULL, NULL, 0, '{}', 0, CURRENT_TIMESTAMP),
  ('creator', 'Creator', 3, NULL, NULL, 0, '{}', 0, CURRENT_TIMESTAMP),
  ('pro', 'Pro', 4, NULL, NULL, 0, '{}', 0, CURRENT_TIMESTAMP),
  ('master', 'Master', 5, NULL, NULL, 0, '{}', 0, CURRENT_TIMESTAMP),
  ('business', 'Business', 6, NULL, NULL, 0, '{}', 0, CURRENT_TIMESTAMP);

CREATE TABLE IF NOT EXISTS user_subscriptions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  plan_code TEXT NOT NULL REFERENCES subscription_plans(code),
  billing_cycle TEXT NOT NULL CHECK (billing_cycle IN ('monthly', 'yearly')),
  status TEXT NOT NULL CHECK (status IN ('pending', 'trialing', 'active', 'past_due', 'cancelled', 'expired', 'refunded')),
  provider TEXT NOT NULL,
  provider_customer_id TEXT,
  provider_subscription_id TEXT,
  current_period_start TEXT,
  current_period_end TEXT,
  cancel_at_period_end INTEGER NOT NULL DEFAULT 0 CHECK (cancel_at_period_end IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_user_subscriptions_user_status ON user_subscriptions(user_id, status);
CREATE UNIQUE INDEX IF NOT EXISTS idx_user_subscriptions_provider_id ON user_subscriptions(provider, provider_subscription_id) WHERE provider_subscription_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS billing_orders (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  plan_code TEXT REFERENCES subscription_plans(code),
  order_type TEXT NOT NULL CHECK (order_type IN ('subscription', 'credit_pack', 'marketplace')),
  amount_paise INTEGER NOT NULL CHECK (amount_paise >= 0),
  currency TEXT NOT NULL DEFAULT 'INR',
  status TEXT NOT NULL CHECK (status IN ('created', 'pending', 'paid', 'failed', 'refunded', 'partially_refunded')),
  provider TEXT NOT NULL,
  provider_order_id TEXT,
  provider_payment_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_billing_orders_user_created ON billing_orders(user_id, created_at);
CREATE UNIQUE INDEX IF NOT EXISTS idx_billing_orders_provider_order ON billing_orders(provider, provider_order_id) WHERE provider_order_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS billing_webhook_events (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  provider_event_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  payload_sha256 TEXT NOT NULL,
  processed_at TEXT,
  processing_status TEXT NOT NULL DEFAULT 'received' CHECK (processing_status IN ('received', 'processed', 'failed', 'ignored')),
  created_at TEXT NOT NULL,
  UNIQUE(provider, provider_event_id)
);

CREATE TABLE IF NOT EXISTS credit_ledger (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  delta_credits INTEGER NOT NULL CHECK (delta_credits <> 0),
  reason TEXT NOT NULL,
  source_type TEXT NOT NULL CHECK (source_type IN ('subscription', 'purchase', 'usage', 'admin_adjustment', 'refund', 'expiry')),
  source_id TEXT,
  idempotency_key TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_credit_ledger_user_created ON credit_ledger(user_id, created_at);
