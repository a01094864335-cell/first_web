ALTER TABLE rooms ADD COLUMN theme TEXT NOT NULL DEFAULT 'paper'
  CHECK(theme IN ('paper','grass','sunset','night'));
