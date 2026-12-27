-- Tablas del acceso (Cloudflare D1). De Google solo se guarda su identificador, nunca el correo.
CREATE TABLE IF NOT EXISTS people (
  id TEXT PRIMARY KEY, google_sub TEXT UNIQUE NOT NULL, page TEXT UNIQUE NOT NULL, code_hash TEXT NOT NULL,
  name TEXT NOT NULL, alias TEXT, clan TEXT, left_on TEXT, gone INTEGER NOT NULL DEFAULT 0, checked INTEGER NOT NULL, created INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, person TEXT NOT NULL REFERENCES people(id), expires INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS sessions_person ON sessions(person);
CREATE TABLE IF NOT EXISTS tries (key TEXT PRIMARY KEY, n INTEGER NOT NULL, since INTEGER NOT NULL);
