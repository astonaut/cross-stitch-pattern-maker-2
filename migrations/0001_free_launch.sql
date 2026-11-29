CREATE TABLE shipsite_contact_messages (id TEXT PRIMARY KEY, path TEXT NOT NULL, payload TEXT NOT NULL, created_at TEXT NOT NULL, closed_at TEXT, submission_key TEXT NOT NULL UNIQUE);
CREATE INDEX inbox_created ON shipsite_contact_messages(created_at);
CREATE INDEX inbox_closed ON shipsite_contact_messages(closed_at);
CREATE TABLE rate_windows (scope TEXT NOT NULL, subject_hash TEXT NOT NULL, window_start INTEGER NOT NULL, n INTEGER NOT NULL, expires_at INTEGER NOT NULL, PRIMARY KEY(scope, subject_hash, window_start));
CREATE INDEX rate_expiry ON rate_windows(expires_at);
