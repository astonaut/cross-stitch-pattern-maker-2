CREATE TABLE billing_customers(owner TEXT PRIMARY KEY REFERENCES accounts(id), customer TEXT NOT NULL UNIQUE);
CREATE TABLE stripe_subscriptions(id TEXT PRIMARY KEY,owner TEXT NOT NULL REFERENCES accounts(id), plan TEXT NOT NULL, paid_until TEXT, event_time INTEGER NOT NULL);
CREATE INDEX stripe_access ON stripe_subscriptions(owner, paid_until);
