// ============================================================================
//  SEED  —  creates demo accounts + one ready-to-run tournament the first time
//  the server starts, so you can log in and explore immediately. Idempotent:
//  it does nothing if any users already exist.
// ============================================================================

import { data } from './db.js';
import * as repo from './repo.js';
import { hashPassword } from './auth.js';
import { DEMO_PASSWORD, MASTER_ADMIN_EMAIL, MASTER_ADMIN_PASSWORD, MASTER_ADMIN_NAME } from './config.js';

// Make sure the master admin account exists (runs every startup, even on an
// existing database). Safe to call repeatedly.
function ensureMasterAdmin() {
  if (repo.getUserByEmail(MASTER_ADMIN_EMAIL)) return;
  repo.createUser({
    email: MASTER_ADMIN_EMAIL,
    name: MASTER_ADMIN_NAME,
    passwordHash: hashPassword(MASTER_ADMIN_PASSWORD),
    isSuper: true,
  });
  console.log('👑 Master admin ready: ' + MASTER_ADMIN_EMAIL);
}

export function seed() {
  const fresh = data.users.length === 0;
  ensureMasterAdmin();
  if (!fresh) return; // demo data already seeded (or real data in use)

  console.log('🌱 Seeding demo data…');
  const pw = hashPassword(DEMO_PASSWORD);
  // Owner & admin log in by EMAIL.
  const owner = repo.createUser({ email: 'owner@demo.com', name: 'Tournament Owner', passwordHash: pw });
  repo.createUser({ email: 'admin@demo.com', name: 'Auction Admin', passwordHash: pw });
  // Team owners log in by USERNAME (no email).
  const teamOwners = [
    repo.createUser({ username: 'mumbai', name: 'Mumbai Owner', passwordHash: pw }),
    repo.createUser({ username: 'chennai', name: 'Chennai Owner', passwordHash: pw }),
    repo.createUser({ username: 'bangalore', name: 'Bangalore Owner', passwordHash: pw }),
    repo.createUser({ username: 'kolkata', name: 'Kolkata Owner', passwordHash: pw }),
  ];

  // Small 4-team / 4-player setup so a full auction plays out in ~2 minutes.
  const t = repo.createTournament({
    name: 'Demo Premier League',
    ownerId: owner.id,
    settings: {
      squadMin: 4, squadMax: 4, budgetPerSlot: 10000,
      basePrice: 2000, bidIncrement: 1000, firstBidSeconds: 15, nextBidSeconds: 10,
    },
    teamNames: ['Mumbai Mavericks', 'Chennai Chargers', 'Bangalore Blasters', 'Kolkata Knights'],
  });
  repo.updateTournament(t.id, { admin_email: 'admin@demo.com' });

  const teams = repo.listTeams(t.id);
  teams.forEach((tm, i) => repo.setTeamOwnerUser(tm.id, teamOwners[i].id));

  const pool = [
    ['Rohit Varma', 31, 'Batsman', 'A+'], ['Virat Nair', 33, 'Batsman', 'A+'],
    ['Shubman Rao', 24, 'Batsman', 'A'], ['David Mathew', 27, 'Batsman', 'B'],
    ['Jasprit Shah', 28, 'Bowler', 'A+'], ['Trent Boulter', 32, 'Bowler', 'A'],
    ['Rashid Khanna', 26, 'Bowler', 'A'], ['Mohammed Siraj', 29, 'Bowler', 'B'],
    ['Hardik Desai', 28, 'All-rounder', 'A+'], ['Ben Stoke', 33, 'All-rounder', 'A'],
    ['Ravindra Menon', 34, 'All-rounder', 'B'], ['Glenn Maxfield', 32, 'All-rounder', 'A'],
    ['MS Dhanraj', 38, 'Wicket-keeper', 'A'], ['Rishabh Panth', 26, 'Wicket-keeper', 'B'],
    ['Quinton Cook', 31, 'Wicket-keeper', 'C'], ['Ishan Kishor', 25, 'Wicket-keeper', 'C'],
  ];
  pool.forEach(([name, age, type, category]) => {
    const p = repo.addPlayer({ tournamentId: t.id, name, age, type, category });
    repo.setPlayerStatus(p.id, 'approved');
  });
  // Two pending registrations so the approval queue isn't empty.
  repo.addPlayer({ tournamentId: t.id, name: 'Sanju Verma', age: 30, type: 'Wicket-keeper', category: 'C' });
  repo.addPlayer({ tournamentId: t.id, name: 'Marcus Stone', age: 30, type: 'All-rounder', category: 'B' });

  console.log('✅ Seed complete. (password for all: ' + DEMO_PASSWORD + ')');
  console.log('   By email:    owner@demo.com · admin@demo.com');
  console.log('   By username: mumbai · chennai · bangalore · kolkata');
}
