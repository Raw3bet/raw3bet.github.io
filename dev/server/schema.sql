-- Base D1 de RAW3BET (SQLite). À appliquer avec : npx wrangler d1 execute raw3bet --file=schema.sql
CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY,
  nick TEXT NOT NULL,
  created INTEGER NOT NULL,
  xp INTEGER NOT NULL DEFAULT 0
);
-- Registre de la bankroll : une ligne par opération, jamais modifiée ni supprimée.
CREATE TABLE IF NOT EXISTS ledger (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  account TEXT NOT NULL,
  delta INTEGER NOT NULL,      -- centimes d'euros fictifs (+ crédit, - débit)
  reason TEXT NOT NULL,        -- start | refill | buyin | cashout | prize | refund
  ref TEXT,                    -- table / tournoi concerné
  ts INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS ledger_acc ON ledger(account);
-- Historique des mains jouées sur le serveur (pour vérifier les résultats et les classements).
CREATE TABLE IF NOT EXISTS hands (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tbl TEXT NOT NULL,
  no INTEGER NOT NULL,
  data TEXT NOT NULL,          -- JSON : joueurs, cartes, actions, gains
  ts INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS hands_tbl ON hands(tbl);
