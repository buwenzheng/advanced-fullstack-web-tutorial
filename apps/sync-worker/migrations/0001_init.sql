-- 个人安全云同步增量实体表（Last-Write-Wins 按 updated_at）
CREATE TABLE IF NOT EXISTS sync_entities (
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  version INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0,
  payload TEXT NOT NULL,
  PRIMARY KEY (entity_type, entity_id)
);

CREATE INDEX IF NOT EXISTS idx_sync_updated ON sync_entities (updated_at);
