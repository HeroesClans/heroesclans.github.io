-- Tablas del acceso (Cloudflare D1). De Google solo se guarda su identificador, nunca el correo.
CREATE TABLE IF NOT EXISTS people (
  id TEXT PRIMARY KEY, google_sub TEXT UNIQUE NOT NULL, page TEXT UNIQUE NOT NULL, code_hash TEXT NOT NULL,
  name TEXT NOT NULL, alias TEXT, clan TEXT, left_on TEXT, gone INTEGER NOT NULL DEFAULT 0, checked INTEGER NOT NULL, created INTEGER NOT NULL,
  -- en una base anterior, cada columna que falte: ALTER TABLE people ADD COLUMN …
  admin INTEGER NOT NULL DEFAULT 0, leader INTEGER NOT NULL DEFAULT 0, led TEXT NOT NULL DEFAULT '[]'
);
CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, person TEXT NOT NULL REFERENCES people(id), expires INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS sessions_person ON sessions(person);
CREATE TABLE IF NOT EXISTS tries (key TEXT PRIMARY KEY, n INTEGER NOT NULL, since INTEGER NOT NULL);
-- Hábitos y progreso: el estado que entienden las reglas de js/habits.js. «rev» evita que dos dispositivos se pisen.
CREATE TABLE IF NOT EXISTS profiles (person TEXT PRIMARY KEY REFERENCES people(id), state TEXT NOT NULL, rev INTEGER NOT NULL, battles INTEGER NOT NULL DEFAULT 0, updated INTEGER NOT NULL);
-- Quién se ha apuntado a cada batalla con el botón «Participo»
CREATE TABLE IF NOT EXISTS joins (battle TEXT NOT NULL, person TEXT NOT NULL REFERENCES people(id), at INTEGER NOT NULL, PRIMARY KEY (battle, person));
-- Clasificación interna calculada, para no preguntar a Notion en cada visita
CREATE TABLE IF NOT EXISTS cache (key TEXT PRIMARY KEY, json TEXT NOT NULL, at INTEGER NOT NULL);
