CREATE TABLE IF NOT EXISTS foods (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  calories REAL NOT NULL,
  protein REAL NOT NULL,
  carbs REAL NOT NULL,
  fat REAL NOT NULL,
  fiber REAL,
  sugar REAL,
  sodium REAL
);
CREATE VIRTUAL TABLE IF NOT EXISTS food_search USING fts5(name, tokenize='unicode61 remove_diacritics 2');
CREATE TABLE IF NOT EXISTS aliases (
  food_id INTEGER NOT NULL REFERENCES foods(id),
  locale TEXT NOT NULL,
  name TEXT NOT NULL,
  PRIMARY KEY (food_id, locale, name)
);
CREATE INDEX IF NOT EXISTS aliases_locale ON aliases(locale, name);
CREATE TABLE IF NOT EXISTS ingredient_links (
  ingredient_id TEXT PRIMARY KEY,
  food_id INTEGER NOT NULL REFERENCES foods(id)
);
CREATE TABLE IF NOT EXISTS portions (
  food_id INTEGER NOT NULL REFERENCES foods(id),
  label TEXT NOT NULL,
  grams REAL NOT NULL,
  PRIMARY KEY (food_id, label)
);
