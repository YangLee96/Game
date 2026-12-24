-- 轻量页面访问统计（仅存加盐当日访客哈希，不存原始 IP）
CREATE TABLE IF NOT EXISTS pageviews (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  site         TEXT    NOT NULL,
  path         TEXT    NOT NULL,
  day          TEXT    NOT NULL,
  visitor_hash TEXT    NOT NULL,
  referrer     TEXT    NOT NULL DEFAULT '',
  country      TEXT    NOT NULL DEFAULT '',
  created_at   INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pv_site_day  ON pageviews (site, day);
CREATE INDEX IF NOT EXISTS idx_pv_site_path ON pageviews (site, path, day);
CREATE INDEX IF NOT EXISTS idx_pv_visitor   ON pageviews (visitor_hash, created_at);
