CREATE TABLE guest_sessions (
  token_hash TEXT PRIMARY KEY,
  visitor TEXT NOT NULL REFERENCES visitors(id),
  expires INTEGER NOT NULL
);
CREATE INDEX guest_sessions_expiry ON guest_sessions(expires);
CREATE TABLE user_blocks (
  visitor TEXT NOT NULL REFERENCES visitors(id),
  target TEXT NOT NULL REFERENCES visitors(player),
  PRIMARY KEY(visitor,target)
);
CREATE TABLE safety_reports (
  id TEXT PRIMARY KEY,
  reporter TEXT NOT NULL REFERENCES visitors(id),
  room TEXT NOT NULL REFERENCES rooms(id),
  target TEXT NOT NULL REFERENCES visitors(player),
  message_seq INTEGER,
  message TEXT,
  reason TEXT NOT NULL,
  created INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','resolved','dismissed'))
);
CREATE INDEX safety_reports_queue ON safety_reports(status,created);
CREATE TABLE user_suspensions (
  player TEXT PRIMARY KEY REFERENCES visitors(player),
  until INTEGER NOT NULL,
  reason TEXT NOT NULL
);
