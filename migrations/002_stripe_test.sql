BEGIN;
ALTER TABLE checkouts
  ADD COLUMN IF NOT EXISTS provider text,
  ADD COLUMN IF NOT EXISTS session_id text,
  ADD COLUMN IF NOT EXISTS payment_intent text,
  ADD COLUMN IF NOT EXISTS subscription_id uuid REFERENCES subscriptions(id),
  ADD COLUMN IF NOT EXISTS settled_at timestamptz;
CREATE UNIQUE INDEX IF NOT EXISTS checkout_session ON checkouts(session_id);
CREATE UNIQUE INDEX IF NOT EXISTS checkout_payment ON checkouts(payment_intent);
CREATE UNIQUE INDEX IF NOT EXISTS checkout_subscription ON checkouts(subscription_id);
CREATE UNIQUE INDEX IF NOT EXISTS one_stripe_checkout ON checkouts(user_id)
  WHERE provider='stripe_test' AND status IN ('creating','open','processing','review');
CREATE TABLE IF NOT EXISTS stripe_events (
  event_id text PRIMARY KEY,
  checkout_id uuid NOT NULL REFERENCES checkouts(id),
  event_type text NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE credit_purchases
  ADD COLUMN IF NOT EXISTS checkout_id uuid REFERENCES checkouts(id),
  ADD COLUMN IF NOT EXISTS payment_intent text;
CREATE UNIQUE INDEX IF NOT EXISTS credit_purchase_checkout ON credit_purchases(checkout_id);
CREATE UNIQUE INDEX IF NOT EXISTS credit_purchase_payment ON credit_purchases(payment_intent);
COMMIT;
