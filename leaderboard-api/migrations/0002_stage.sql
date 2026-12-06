-- 星海山海按星域分榜：新增 stage 列（热血字节恒为 0）
ALTER TABLE scores ADD COLUMN stage INTEGER NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS idx_scores_stage ON scores (game, stage, score DESC, time ASC);
