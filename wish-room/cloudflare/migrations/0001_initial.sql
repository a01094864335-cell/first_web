CREATE TABLE visitors (
  id TEXT PRIMARY KEY,
  player TEXT UNIQUE NOT NULL,
  nickname TEXT NOT NULL,
  stars INTEGER NOT NULL DEFAULT 3 CHECK (stars BETWEEN 0 AND 99),
  earned INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE rooms (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  owner TEXT NOT NULL REFERENCES visitors(id),
  closed INTEGER NOT NULL DEFAULT 0,
  pray INTEGER NOT NULL DEFAULT 0,
  bow INTEGER NOT NULL DEFAULT 0,
  thumb INTEGER NOT NULL DEFAULT 0,
  dab INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE kicks (
  room TEXT NOT NULL REFERENCES rooms(id),
  player TEXT NOT NULL REFERENCES visitors(player),
  until INTEGER NOT NULL,
  PRIMARY KEY (room, player)
);
CREATE TABLE taps (
  room TEXT NOT NULL REFERENCES rooms(id),
  player TEXT NOT NULL REFERENCES visitors(player),
  event TEXT NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('pray','bow','thumb','dab')),
  created INTEGER NOT NULL,
  PRIMARY KEY (room, player, event)
);
CREATE TRIGGER apply_tap AFTER INSERT ON taps BEGIN
  UPDATE rooms SET pray=pray+(NEW.action='pray'), bow=bow+(NEW.action='bow'),
    thumb=thumb+(NEW.action='thumb'), dab=dab+(NEW.action='dab') WHERE id=NEW.room;
  UPDATE visitors SET stars=stars+1,earned=NEW.created
    WHERE player=NEW.player AND stars<99 AND earned<=NEW.created-2500;
END;
