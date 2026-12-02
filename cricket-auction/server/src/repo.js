// ============================================================================
//  REPO  —  every data read/write lives here. The rest of the app never
//  touches the store directly. To move to a managed database on AWS, this is
//  the only file you change; the function signatures stay the same.
//
//  Objects keep snake_case field names (owner_email, photo_path, …) so the
//  shape matches what the routes and auction engine already expect.
// ============================================================================

import { data, save, nextId } from './db.js';
import { nanoid } from 'nanoid';
import { DEFAULT_FOOD_OPTIONS } from './config.js';

const now = () => new Date().toISOString();
const byId = (a, b) => a.id - b.id;

// ---- users ----------------------------------------------------------------

// A user has EITHER an email (owners / tournament admins) OR a username
// (team owners) — whichever they log in with.
export function createUser({ email, username, name, passwordHash, isSuper }) {
  const u = {
    id: nextId('users'),
    email: email ? String(email).trim().toLowerCase() : null,
    username: username ? String(username).trim().toLowerCase() : null,
    name,
    password_hash: passwordHash,
    is_super: !!isSuper, // super admin: full control of every tournament
    created_at: now(),
  };
  data.users.push(u);
  save();
  return u;
}
export function getUserByEmail(email) {
  if (!email) return undefined;
  const e = String(email).trim().toLowerCase();
  return data.users.find((u) => u.email === e);
}
export function getUserByUsername(username) {
  if (!username) return undefined;
  const n = String(username).trim().toLowerCase();
  return data.users.find((u) => u.username === n);
}
// Login lookup: the typed value may be an email or a username (spaces tolerated).
export function getUserByIdentifier(identifier) {
  if (!identifier) return undefined;
  const v = String(identifier).trim().toLowerCase();
  return data.users.find((u) => u.email === v || u.username === v);
}
export function getUserById(id) {
  return data.users.find((u) => u.id === id);
}
export function updateUserCredentials(id, { name, passwordHash }) {
  const u = getUserById(id);
  if (!u) return undefined;
  if (name != null) u.name = name;
  if (passwordHash) u.password_hash = passwordHash;
  save();
  return u;
}
export function publicUser(u) {
  return u ? { id: u.id, email: u.email, username: u.username || null, name: u.name, isSuper: !!u.is_super } : null;
}

// ---- tournaments ----------------------------------------------------------

export function createTournament({ name, ownerId, settings, teamNames }) {
  const t = {
    id: nextId('tournaments'),
    name,
    owner_id: ownerId,
    admin_email: null,
    public_code: nanoid(8),
    squad_min: settings.squadMin,
    squad_max: settings.squadMax,
    budget_per_slot: settings.budgetPerSlot,
    base_price: settings.basePrice,
    bid_increment: settings.bidIncrement,
    first_bid_seconds: settings.firstBidSeconds,
    next_bid_seconds: settings.nextBidSeconds,
    food_options: Array.isArray(settings.foodOptions) && settings.foodOptions.length
      ? settings.foodOptions : [...DEFAULT_FOOD_OPTIONS],
    payment_qr_path: null,
    registration_deadline: null, // ISO string; registration auto-closes past it
    registration_open: 1,
    status: 'setup',
    created_at: now(),
  };
  data.tournaments.push(t);
  teamNames.forEach((tn) => data.teams.push({
    id: nextId('teams'), tournament_id: t.id, name: tn, owner_email: null, created_at: now(),
  }));
  save();
  return t;
}

export function getTournamentById(id) {
  return data.tournaments.find((t) => t.id === id);
}
export function getTournamentByCode(code) {
  return data.tournaments.find((t) => t.public_code === code);
}

export function updateTournament(id, fields) {
  const t = getTournamentById(id);
  if (!t) return undefined;
  const allowed = ['name', 'admin_email', 'registration_open', 'status',
    'squad_min', 'squad_max', 'budget_per_slot', 'base_price', 'bid_increment',
    'first_bid_seconds', 'next_bid_seconds', 'food_options', 'payment_qr_path', 'registration_deadline'];
  for (const k of Object.keys(fields)) if (allowed.includes(k)) t[k] = fields[k];
  save();
  return t;
}

// Tournaments this user touches, each tagged with the user's role(s).
export function listTournamentsForUser(user) {
  const email = user.email;
  // A super admin sees and controls every tournament.
  const rows = user.is_super
    ? [...data.tournaments]
    : data.tournaments.filter((t) =>
        t.owner_id === user.id ||
        (t.admin_email && t.admin_email === email) ||
        data.teams.some((tm) => tm.tournament_id === t.id && teamOwnedBy(tm, user))
      );
  rows.sort((a, b) => (a.created_at < b.created_at ? 1 : -1)); // newest first
  return rows.map((t) => ({ ...t, myRole: roleFor(user, t) }));
}

export function budgetPerTeam(t) {
  return t.budget_per_slot * t.squad_max;
}

// Registration is open only if the toggle is on AND the deadline (if set) hasn't passed.
export function isRegistrationOpen(t) {
  if (!t.registration_open) return false;
  if (t.registration_deadline && Date.now() >= Date.parse(t.registration_deadline)) return false;
  return true;
}

// ---- role / access --------------------------------------------------------

// Does this team belong to this user? By linked account (username owners) or
// by matching email (legacy email-assigned owners).
function teamOwnedBy(tm, user) {
  if (tm.owner_user_id != null && tm.owner_user_id === user.id) return true;
  if (tm.owner_email && user.email && tm.owner_email === user.email) return true;
  return false;
}

export function roleFor(user, tournament) {
  const sup = !!user.is_super; // master admin: owner-level power everywhere
  const isOwner = sup || tournament.owner_id === user.id;
  const isAdmin = isOwner ||
    (tournament.admin_email && user.email && tournament.admin_email === user.email);
  const ownedTeamIds = data.teams
    .filter((tm) => tm.tournament_id === tournament.id && teamOwnedBy(tm, user))
    .map((tm) => tm.id);
  return { isOwner, isAdmin: !!isAdmin, isSuper: sup, ownedTeamIds, isTeamOwner: ownedTeamIds.length > 0 };
}

// ---- teams ----------------------------------------------------------------

export function listTeams(tournamentId) {
  return data.teams.filter((tm) => tm.tournament_id === tournamentId).sort(byId);
}
export function getTeam(id) {
  return data.teams.find((tm) => tm.id === id);
}
export function addTeam(tournamentId, name) {
  const tm = { id: nextId('teams'), tournament_id: tournamentId, name,
    owner_email: null, owner_user_id: null, created_at: now() };
  data.teams.push(tm);
  save();
  return tm;
}
export function updateTeam(id, { name, owner_email, owner_user_id }) {
  const tm = getTeam(id);
  if (!tm) return undefined;
  if (name != null) tm.name = name;
  if (owner_email !== undefined) tm.owner_email = owner_email ? String(owner_email).toLowerCase() : null;
  if (owner_user_id !== undefined) tm.owner_user_id = owner_user_id;
  save();
  return tm;
}
// Link a team to a username-based owner account (clears any legacy email owner).
export function setTeamOwnerUser(teamId, userId) {
  const tm = getTeam(teamId);
  if (!tm) return undefined;
  tm.owner_user_id = userId;
  tm.owner_email = null;
  save();
  return tm;
}
export function deleteTeam(id) {
  const i = data.teams.findIndex((tm) => tm.id === id);
  if (i >= 0) { data.teams.splice(i, 1); save(); }
}

// ---- players --------------------------------------------------------------

export function listPlayers(tournamentId, status) {
  let rows = data.players.filter((p) => p.tournament_id === tournamentId);
  if (status) rows = rows.filter((p) => p.status === status);
  return rows.sort(byId);
}
export function getPlayer(id) {
  return data.players.find((p) => p.id === id);
}
export function addPlayer({ tournamentId, name, age, type, category, photoPath, tshirtSize, foodPref, paymentPoc, paymentScreenshotPath }) {
  const p = {
    id: nextId('players'),
    tournament_id: tournamentId,
    name, age, type,
    category: category || null,
    tshirt_size: tshirtSize || null,
    food_pref: foodPref || null,
    payment_poc: paymentPoc || null,
    payment_screenshot_path: paymentScreenshotPath || null,
    photo_path: photoPath || null,
    status: 'pending',          // pending | approved | rejected
    auction_status: 'pool',     // pool | sold | unsold
    sold_to_team_id: null,
    sold_price: null,
    created_at: now(),
  };
  data.players.push(p);
  save();
  return p;
}
export function setPlayerStatus(id, status) {
  const p = getPlayer(id);
  if (!p) return undefined;
  p.status = status;
  save();
  return p;
}
// Organizer assigns / changes a player's grade (A+, A, …) or clears it (null).
export function setPlayerCategory(id, category) {
  const p = getPlayer(id);
  if (!p) return undefined;
  p.category = category || null;
  save();
  return p;
}
export function approvedPlayers(tournamentId) {
  return data.players
    .filter((p) => p.tournament_id === tournamentId && p.status === 'approved')
    .sort(byId);
}
// Put a single player back into the pool (used when launching a category round).
export function setPlayerAuctionStatus(id, status) {
  const p = getPlayer(id);
  if (!p) return;
  p.auction_status = status;
  if (status !== 'sold') { p.sold_to_team_id = null; p.sold_price = null; }
  save();
}
export function resetAuctionForApproved(tournamentId) {
  data.players.forEach((p) => {
    if (p.tournament_id === tournamentId && p.status === 'approved') {
      p.auction_status = 'pool';
      p.sold_to_team_id = null;
      p.sold_price = null;
    }
  });
  save();
}
export function recordSale(playerId, teamId, price) {
  const p = getPlayer(playerId);
  if (!p) return;
  p.auction_status = 'sold';
  p.sold_to_team_id = teamId;
  p.sold_price = price;
  save();
}
export function recordUnsold(playerId) {
  const p = getPlayer(playerId);
  if (!p) return;
  p.auction_status = 'unsold';
  p.sold_to_team_id = null;
  p.sold_price = null;
  save();
}

// ---- invites --------------------------------------------------------------
//  An invite is a shareable link that, when accepted by a logged-in user,
//  attaches that user (by their account email) as the tournament admin, or as
//  the owner of a specific team. Single-use.

export function createInvite({ tournamentId, kind, teamId }) {
  const inv = {
    id: nextId('invites'),
    token: nanoid(10),
    tournament_id: tournamentId,
    kind,                       // 'admin' | 'team'
    team_id: teamId || null,
    created_at: now(),
    accepted_by_email: null,
    active: 1,
  };
  data.invites.push(inv);
  save();
  return inv;
}
export function getInviteByToken(token) {
  return data.invites.find((i) => i.token === token);
}
export function acceptInvite(token, userEmail) {
  const inv = getInviteByToken(token);
  if (!inv) return { error: 'This invite link is not valid.' };
  if (!inv.active) return { error: 'This invite link has already been used.' };
  const email = String(userEmail).toLowerCase();

  if (inv.kind === 'admin') {
    updateTournament(inv.tournament_id, { admin_email: email });
  } else if (inv.kind === 'team') {
    const tm = getTeam(inv.team_id);
    if (!tm) return { error: 'The team for this invite no longer exists.' };
    updateTeam(inv.team_id, { name: tm.name, owner_email: email });
  } else {
    return { error: 'This invite link is not valid.' };
  }

  inv.active = 0;
  inv.accepted_by_email = email;
  save();
  return { ok: true, tournamentId: inv.tournament_id };
}
