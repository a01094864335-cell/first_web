ALTER TABLE rooms ADD COLUMN centerpiece TEXT NOT NULL DEFAULT 'none'
  CHECK(centerpiece IN ('none','tree','star','moon','box'));
ALTER TABLE rooms ADD COLUMN listed INTEGER NOT NULL DEFAULT 0 CHECK(listed IN (0,1));
