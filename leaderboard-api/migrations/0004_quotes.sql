-- AI 产业链上市公司行情缓存表（每 5 分钟刷新一次，兜底防上游抖动）
CREATE TABLE IF NOT EXISTS stock_quotes (
  symbol      TEXT    PRIMARY KEY,
  price       REAL    NOT NULL,
  change_val  REAL    NOT NULL DEFAULT 0,
  change_pct  REAL    NOT NULL DEFAULT 0,
  currency    TEXT    NOT NULL DEFAULT 'USD',
  exchange    TEXT    NOT NULL DEFAULT '',
  market_time INTEGER NOT NULL DEFAULT 0,
  spark       TEXT    NOT NULL DEFAULT '[]',
  updated_at  INTEGER NOT NULL
);
