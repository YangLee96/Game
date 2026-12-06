-- 全网排行榜：每条记录是一次通关提交
CREATE TABLE IF NOT EXISTS scores (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  game       TEXT    NOT NULL,
  name       TEXT    NOT NULL,
  anon       INTEGER NOT NULL DEFAULT 0,
  score      INTEGER NOT NULL,
  time       INTEGER NOT NULL,          -- 用时（秒）
  grade      TEXT    NOT NULL DEFAULT '',
  hell       INTEGER NOT NULL DEFAULT 0,
  retries    INTEGER NOT NULL DEFAULT 0,
  ip_hash    TEXT    NOT NULL,          -- 加盐哈希，只用于限流，不存原始 IP
  created_at INTEGER NOT NULL           -- Unix 秒
);
CREATE INDEX IF NOT EXISTS idx_scores_rank ON scores (game, score DESC, time ASC);
CREATE INDEX IF NOT EXISTS idx_scores_ip   ON scores (ip_hash, created_at);

-- 沿用原来写在游戏里的首条通关记录
INSERT INTO scores (game, name, anon, score, time, grade, hell, retries, ip_hash, created_at)
VALUES ('byte-fighter', '李阳', 0, 128600, 402, 'O', 0, 0, 'seed', 1796515200);
