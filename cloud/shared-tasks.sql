CREATE TABLE IF NOT EXISTS task_links (
 id TEXT PRIMARY KEY, owner TEXT NOT NULL, peer TEXT, owner_label TEXT NOT NULL, peer_label TEXT,
 code TEXT UNIQUE, expires INTEGER NOT NULL, active INTEGER NOT NULL DEFAULT 0,
 CHECK (owner <> peer)
);
CREATE INDEX IF NOT EXISTS task_links_owner ON task_links(owner);
CREATE INDEX IF NOT EXISTS task_links_peer ON task_links(peer);
CREATE TABLE IF NOT EXISTS shared_tasks (
 id TEXT PRIMARY KEY, link TEXT NOT NULL REFERENCES task_links(id) ON DELETE CASCADE,
 sender TEXT NOT NULL, title TEXT NOT NULL, due INTEGER, status TEXT NOT NULL,
 version INTEGER NOT NULL DEFAULT 1, history TEXT NOT NULL, updated INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS shared_tasks_link ON shared_tasks(link,updated);
