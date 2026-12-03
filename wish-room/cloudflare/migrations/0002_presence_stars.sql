DROP TRIGGER apply_tap;

CREATE TRIGGER apply_tap AFTER INSERT ON taps BEGIN
  UPDATE rooms SET pray=pray+(NEW.action='pray'), bow=bow+(NEW.action='bow'),
    thumb=thumb+(NEW.action='thumb'), dab=dab+(NEW.action='dab') WHERE id=NEW.room;
END;
