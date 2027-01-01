-- Trades with the game's bank (market rework of January 2027): the offered resource went to the bank, which pays less
-- than the market rate.
ALTER TABLE market_trades ADD COLUMN bank INTEGER NOT NULL DEFAULT 0;
