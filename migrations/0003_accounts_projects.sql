CREATE TABLE accounts(id TEXT PRIMARY KEY,plan TEXT,paid_until TEXT,intro_used INTEGER NOT NULL DEFAULT 0);
CREATE TABLE sessions(token TEXT PRIMARY KEY,owner TEXT NOT NULL REFERENCES accounts(id),expires INTEGER NOT NULL);
CREATE TABLE oauth_states(state TEXT PRIMARY KEY,browser TEXT NOT NULL,nonce TEXT NOT NULL,verifier TEXT NOT NULL,target TEXT NOT NULL,expires INTEGER NOT NULL,callback TEXT NOT NULL);
CREATE TABLE projects(id TEXT PRIMARY KEY,owner TEXT NOT NULL,name TEXT NOT NULL,request_key TEXT NOT NULL,UNIQUE(owner,request_key));
CREATE TABLE versions(id TEXT PRIMARY KEY,owner TEXT NOT NULL,project TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,bytes INTEGER NOT NULL,ready INTEGER DEFAULT 0,request_key TEXT NOT NULL,digest TEXT NOT NULL,UNIQUE(owner,request_key));
CREATE INDEX versions_project ON versions(project);
CREATE TABLE bundles(id TEXT PRIMARY KEY,owner TEXT NOT NULL,members TEXT NOT NULL,period TEXT NOT NULL,ready INTEGER DEFAULT 0,bytes INTEGER DEFAULT 0,request_key TEXT NOT NULL,UNIQUE(owner,request_key));
