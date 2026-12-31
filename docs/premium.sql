CREATE TABLE IF NOT EXISTS passes (
 id TEXT PRIMARY KEY,
 recovery TEXT UNIQUE NOT NULL,
 used INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS voice_budget (
 id INTEGER PRIMARY KEY CHECK(id=1),
 remaining INTEGER NOT NULL CHECK(remaining>=0)
);
INSERT OR IGNORE INTO voice_budget VALUES (1,0);
CREATE TRIGGER IF NOT EXISTS consume_voice BEFORE UPDATE OF used ON passes
WHEN NEW.used > OLD.used BEGIN
 SELECT CASE WHEN COALESCE((SELECT remaining FROM voice_budget WHERE id=1),0)<1
 THEN RAISE(ABORT,'budget exhausted') END;
 UPDATE voice_budget SET remaining=remaining-1 WHERE id=1;
END;
