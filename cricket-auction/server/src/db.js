// ============================================================================
//  DATA STORE  —  a tiny pure-JavaScript store backed by one JSON file.
//
//  WHY NOT A REAL DATABASE ENGINE HERE: a native engine (like better-sqlite3)
//  must be compiled for each machine's OS + Node version, which breaks easily
//  on Windows/macOS without developer build tools. This store is plain JS, so
//  it runs anywhere with zero setup. The whole app's data is small (a handful
//  of tournaments, teams and players), so a JSON file is more than enough.
//
//  All reads/writes go through repo.js, so when you deploy to AWS you can
//  swap this for a managed database (RDS/Postgres or DynamoDB) by changing
//  that one file — the rest of the app doesn't care how data is stored.
// ============================================================================

import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'fs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dataDir = join(__dirname, '..', 'data');
const dataFile = join(dataDir, 'auction.json');

// The in-memory database. repo.js reads and writes these arrays directly.
export const data = {
  seq: { users: 0, tournaments: 0, teams: 0, players: 0, invites: 0 }, // auto-increment counters
  users: [],
  tournaments: [],
  teams: [],
  players: [],
  invites: [],
};

// Load the JSON file into memory (or start empty). Called once on boot.
export function initSchema() {
  mkdirSync(dataDir, { recursive: true });
  if (existsSync(dataFile)) {
    try {
      const parsed = JSON.parse(readFileSync(dataFile, 'utf8'));
      // Mutate the existing `data` object so references in repo.js stay valid.
      data.seq = { ...data.seq, ...(parsed.seq || {}) };
      data.users = parsed.users || [];
      data.tournaments = parsed.tournaments || [];
      data.teams = parsed.teams || [];
      data.players = parsed.players || [];
      data.invites = parsed.invites || [];
    } catch (e) {
      console.error('⚠️  Could not read data file; starting fresh.', e.message);
    }
  }
}

// Persist the whole store to disk. Called after every write (data is tiny).
export function save() {
  try {
    mkdirSync(dataDir, { recursive: true });
    writeFileSync(dataFile, JSON.stringify(data, null, 2));
  } catch (e) {
    console.error('⚠️  Failed to save data file:', e.message);
  }
}

// Next id for a table (mimics SQL AUTOINCREMENT).
export function nextId(table) {
  data.seq[table] = (data.seq[table] || 0) + 1;
  return data.seq[table];
}
