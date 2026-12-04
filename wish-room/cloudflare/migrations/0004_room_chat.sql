CREATE TABLE room_chat (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  room TEXT NOT NULL REFERENCES rooms(id),
  player TEXT NOT NULL,
  event TEXT NOT NULL,
  nickname TEXT NOT NULL,
  message TEXT NOT NULL,
  created INTEGER NOT NULL,
  UNIQUE(room,player,event)
);
CREATE INDEX room_chat_recent ON room_chat(room,seq DESC);
