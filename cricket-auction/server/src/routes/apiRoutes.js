import { Router } from 'express';
import * as repo from '../repo.js';
import { requireAuth, hashPassword } from '../auth.js';
import { upload, publicPath } from '../uploads.js';
import { playersCsv, resultsCsv, resultsPdf } from '../export.js';
import * as auctionManager from '../auctionManager.js';
import { TOURNAMENT_DEFAULTS, PLAYER_TYPES, PLAYER_CATEGORIES, TSHIRT_SIZES, DEFAULT_FOOD_OPTIONS } from '../config.js';

const router = Router();
router.use(requireAuth);

// ---- middleware: load a tournament + the caller's role in it ----
function loadTournament(req, res, next) {
  const t = repo.getTournamentById(Number(req.params.id));
  if (!t) return res.status(404).json({ error: 'Tournament not found.' });
  req.tournament = t;
  req.role = repo.roleFor(req.user, t);
  next();
}
function requireInvolved(req, res, next) {
  const r = req.role;
  if (!r.isOwner && !r.isAdmin && !r.isTeamOwner)
    return res.status(403).json({ error: 'You are not part of this tournament.' });
  next();
}
function requireAdmin(req, res, next) {
  if (!req.role.isAdmin) return res.status(403).json({ error: 'Admins only.' });
  next();
}
function requireOwner(req, res, next) {
  if (!req.role.isOwner) return res.status(403).json({ error: 'Only the tournament owner can do this.' });
  next();
}

// ---- build the rich detail object a tournament screen needs ----
function tournamentDetail(tournament, user) {
  const role = repo.roleFor(user, tournament);
  const allPlayers = repo.listPlayers(tournament.id);
  const budgetPerTeam = repo.budgetPerTeam(tournament);

  const teams = repo.listTeams(tournament.id).map((tm) => {
    const bought = allPlayers.filter((p) => p.sold_to_team_id === tm.id && p.auction_status === 'sold');
    const spent = bought.reduce((s, p) => s + (p.sold_price || 0), 0);
    const ownerUser = tm.owner_user_id ? repo.getUserById(tm.owner_user_id) : null;
    return {
      id: tm.id, name: tm.name,
      ownerEmail: tm.owner_email,
      ownerUsername: ownerUser ? ownerUser.username : null,
      boughtCount: bought.length, spent, purseLeft: budgetPerTeam - spent,
      isMine: role.ownedTeamIds.includes(tm.id),
    };
  });

  // Admins see every player (incl. pending); others see only approved.
  const players = (role.isAdmin ? allPlayers : allPlayers.filter((p) => p.status === 'approved'))
    .map((p) => ({
      id: p.id, name: p.name, age: p.age, type: p.type, category: p.category, photoPath: p.photo_path,
      tshirtSize: p.tshirt_size || null, foodPref: p.food_pref || null,
      paymentPoc: p.payment_poc || null, paymentScreenshotPath: p.payment_screenshot_path || null,
      status: p.status, auctionStatus: p.auction_status,
      soldToTeamId: p.sold_to_team_id, soldPrice: p.sold_price,
    }));

  const foodOptions = Array.isArray(tournament.food_options) && tournament.food_options.length
    ? tournament.food_options : [...DEFAULT_FOOD_OPTIONS];

  return {
    tournament: {
      id: tournament.id, name: tournament.name, publicCode: tournament.public_code,
      adminEmail: tournament.admin_email,
      registrationOpen: repo.isRegistrationOpen(tournament),
      registrationToggle: !!tournament.registration_open,
      registrationDeadline: tournament.registration_deadline || null,
      status: tournament.status,
      squadMin: tournament.squad_min, squadMax: tournament.squad_max,
      budgetPerSlot: tournament.budget_per_slot, budgetPerTeam,
      basePrice: tournament.base_price, bidIncrement: tournament.bid_increment,
      firstBidSeconds: tournament.first_bid_seconds, nextBidSeconds: tournament.next_bid_seconds,
      foodOptions,
      paymentQrPath: tournament.payment_qr_path || null,
    },
    myRole: role,
    teams,
    players,
    playerTypes: PLAYER_TYPES,
    playerCategories: PLAYER_CATEGORIES,
    tshirtSizes: TSHIRT_SIZES,
    foodOptions,
    isAuctionRunning: auctionManager.isLive(tournament.id),
    counts: {
      pending: allPlayers.filter((p) => p.status === 'pending').length,
      approved: allPlayers.filter((p) => p.status === 'approved').length,
      rejected: allPlayers.filter((p) => p.status === 'rejected').length,
    },
  };
}

// ---- create / list ----
router.post('/tournaments', (req, res) => {
  const b = req.body || {};
  if (!b.name) return res.status(400).json({ error: 'Tournament name is required.' });
  const d = TOURNAMENT_DEFAULTS;
  const settings = {
    squadMin: Number(b.squadMin ?? d.squadMin),
    squadMax: Number(b.squadMax ?? d.squadMax),
    budgetPerSlot: Number(b.budgetPerSlot ?? d.budgetPerSlot),
    basePrice: Number(b.basePrice ?? d.basePrice),
    bidIncrement: Number(b.bidIncrement ?? d.bidIncrement),
    firstBidSeconds: Number(b.firstBidSeconds ?? d.firstBidSeconds),
    nextBidSeconds: Number(b.nextBidSeconds ?? d.nextBidSeconds),
  };
  if (settings.squadMin > settings.squadMax)
    return res.status(400).json({ error: 'Minimum squad size cannot exceed maximum.' });

  const numTeams = Math.max(1, Number(b.numTeams ?? d.numTeams));
  const teamNames = Array.isArray(b.teamNames) && b.teamNames.length
    ? b.teamNames
    : Array.from({ length: numTeams }, (_, i) => 'Team ' + (i + 1));

  const t = repo.createTournament({ name: b.name, ownerId: req.user.id, settings, teamNames });
  res.json(tournamentDetail(t, req.user));
});

router.get('/tournaments', (req, res) => {
  const list = repo.listTournamentsForUser(req.user).map((t) => ({
    id: t.id, name: t.name, status: t.status,
    publicCode: t.public_code, registrationOpen: !!t.registration_open,
    myRole: t.myRole,
  }));
  res.json({ tournaments: list });
});

router.get('/tournaments/:id', loadTournament, requireInvolved, (req, res) => {
  res.json(tournamentDetail(req.tournament, req.user));
});

// ---- update tournament settings / admin / registration ----
router.patch('/tournaments/:id', loadTournament, (req, res) => {
  const b = req.body || {};
  const fields = {};
  // owner-only changes
  if (req.role.isOwner) {
    if (b.adminEmail !== undefined) fields.admin_email = b.adminEmail ? String(b.adminEmail).toLowerCase() : null;
    for (const [k, col] of Object.entries({
      squadMin: 'squad_min', squadMax: 'squad_max', budgetPerSlot: 'budget_per_slot',
      basePrice: 'base_price', bidIncrement: 'bid_increment',
      firstBidSeconds: 'first_bid_seconds', nextBidSeconds: 'next_bid_seconds',
    })) if (b[k] !== undefined) fields[col] = Number(b[k]);
  }
  // admin-or-owner changes
  if (req.role.isAdmin) {
    if (b.name !== undefined) fields.name = b.name;
    if (b.registrationOpen !== undefined) fields.registration_open = b.registrationOpen ? 1 : 0;
    if (b.registrationDeadline !== undefined)
      fields.registration_deadline = b.registrationDeadline ? String(b.registrationDeadline) : null;
    if (b.foodOptions !== undefined) {
      const opts = (Array.isArray(b.foodOptions) ? b.foodOptions : [])
        .map((o) => String(o).trim()).filter(Boolean);
      if (opts.length === 0) return res.status(400).json({ error: 'Add at least one food option.' });
      fields.food_options = opts;
    }
  }
  if (!req.role.isAdmin && !req.role.isOwner)
    return res.status(403).json({ error: 'Admins only.' });

  repo.updateTournament(req.tournament.id, fields);
  res.json(tournamentDetail(repo.getTournamentById(req.tournament.id), req.user));
});

// Admin uploads (or replaces) the payment QR image shown on the registration form.
router.post('/tournaments/:id/payment-qr', loadTournament, requireAdmin, upload.single('qr'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Please choose an image to upload.' });
  repo.updateTournament(req.tournament.id, { payment_qr_path: publicPath(req.file) });
  res.json(tournamentDetail(repo.getTournamentById(req.tournament.id), req.user));
});
router.delete('/tournaments/:id/payment-qr', loadTournament, requireAdmin, (req, res) => {
  repo.updateTournament(req.tournament.id, { payment_qr_path: null });
  res.json(tournamentDetail(repo.getTournamentById(req.tournament.id), req.user));
});

// ---- teams ----
router.post('/tournaments/:id/teams', loadTournament, requireAdmin, (req, res) => {
  if (!req.body?.name) return res.status(400).json({ error: 'Team name is required.' });
  repo.addTeam(req.tournament.id, req.body.name);
  res.json(tournamentDetail(req.tournament, req.user));
});

function loadTeamParent(req, res, next) {
  const team = repo.getTeam(Number(req.params.teamId));
  if (!team) return res.status(404).json({ error: 'Team not found.' });
  const t = repo.getTournamentById(team.tournament_id);
  req.team = team; req.tournament = t; req.role = repo.roleFor(req.user, t);
  next();
}
router.patch('/teams/:teamId', loadTeamParent, requireAdmin, (req, res) => {
  const b = req.body || {};
  repo.updateTeam(req.team.id, { name: b.name, owner_email: b.ownerEmail });
  res.json(tournamentDetail(req.tournament, req.user));
});
router.delete('/teams/:teamId', loadTeamParent, requireAdmin, (req, res) => {
  repo.deleteTeam(req.team.id);
  res.json(tournamentDetail(req.tournament, req.user));
});

// Admin sets (or resets) a team owner's LOGIN — a username + password the
// owner uses to sign in. No email needed for team owners.
router.post('/teams/:teamId/owner-login', loadTeamParent, requireAdmin, (req, res) => {
  const username = String(req.body?.username || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const name = (req.body?.name || '').trim() || req.team.name + ' Owner';

  if (username.length < 3) return res.status(400).json({ error: 'Username must be at least 3 characters.' });
  if (/[^a-z0-9._-]/.test(username)) return res.status(400).json({ error: 'Username can use letters, numbers, dots, dashes and underscores only.' });
  if (password.length < 4) return res.status(400).json({ error: 'Password must be at least 4 characters.' });

  const existing = repo.getUserByUsername(username);
  if (existing && existing.id !== req.team.owner_user_id)
    return res.status(409).json({ error: 'That username is already taken — pick another.' });

  let user;
  if (existing && existing.id === req.team.owner_user_id) {
    // Same owner: just update their name / password.
    user = repo.updateUserCredentials(existing.id, { name, passwordHash: hashPassword(password) });
  } else {
    user = repo.createUser({ username, name, passwordHash: hashPassword(password) });
  }
  repo.setTeamOwnerUser(req.team.id, user.id);
  res.json(tournamentDetail(repo.getTournamentById(req.team.tournament_id), req.user));
});

// ---- player approval ----
function loadPlayerParent(req, res, next) {
  const player = repo.getPlayer(Number(req.params.playerId));
  if (!player) return res.status(404).json({ error: 'Player not found.' });
  const t = repo.getTournamentById(player.tournament_id);
  req.player = player; req.tournament = t; req.role = repo.roleFor(req.user, t);
  next();
}
router.patch('/players/:playerId', loadPlayerParent, requireAdmin, (req, res) => {
  const b = req.body || {};
  // Organizer sets the player's grade (category). '' / null clears it.
  if (b.category !== undefined) {
    if (b.category && !PLAYER_CATEGORIES.includes(b.category))
      return res.status(400).json({ error: 'Invalid category.' });
    repo.setPlayerCategory(req.player.id, b.category || null);
  }
  // Approve / reject / reset.
  if (b.status !== undefined) {
    if (!['approved', 'rejected', 'pending'].includes(b.status))
      return res.status(400).json({ error: 'Invalid status.' });
    repo.setPlayerStatus(req.player.id, b.status);
  }
  res.json(tournamentDetail(req.tournament, req.user));
});

// ---- invites ----
// Owner invites an admin; admin invites a team owner. Returns a token the
// client turns into a shareable /invite/<token> link.
router.post('/tournaments/:id/invites', loadTournament, (req, res) => {
  const kind = req.body?.kind;
  if (kind === 'admin') {
    if (!req.role.isOwner) return res.status(403).json({ error: 'Only the tournament owner can invite an admin.' });
    const inv = repo.createInvite({ tournamentId: req.tournament.id, kind: 'admin' });
    return res.json({ token: inv.token });
  }
  if (kind === 'team') {
    if (!req.role.isAdmin) return res.status(403).json({ error: 'Admins only.' });
    const teamId = Number(req.body.teamId);
    const team = repo.getTeam(teamId);
    if (!team || team.tournament_id !== req.tournament.id)
      return res.status(400).json({ error: 'Unknown team.' });
    const inv = repo.createInvite({ tournamentId: req.tournament.id, kind: 'team', teamId });
    return res.json({ token: inv.token });
  }
  res.status(400).json({ error: 'Invalid invite type.' });
});

// Accept an invite as the logged-in user (attaches them to the role/team).
router.post('/invites/:token/accept', (req, res) => {
  const result = repo.acceptInvite(req.params.token, req.user.email);
  if (result.error) return res.status(400).json({ error: result.error });
  res.json(result);
});

// ---- exports (admin) ----
router.get('/tournaments/:id/export/players.csv', loadTournament, requireAdmin, (req, res) => {
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="players.csv"');
  res.send(playersCsv(req.tournament));
});
router.get('/tournaments/:id/export/results.csv', loadTournament, requireAdmin, (req, res) => {
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="results.csv"');
  res.send(resultsCsv(req.tournament));
});
router.get('/tournaments/:id/export/team-sheets.pdf', loadTournament, requireAdmin, (req, res) => {
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'attachment; filename="team-sheets.pdf"');
  resultsPdf(req.tournament, res);
});

// ---- launch the live auction ----
router.post('/tournaments/:id/launch', loadTournament, requireAdmin, (req, res) => {
  const categories = Array.isArray(req.body?.categories) ? req.body.categories : [];
  const fresh = !!req.body?.fresh;
  const result = auctionManager.launch(req.tournament, { categories, fresh });
  if (result.error) return res.status(400).json({ error: result.error });
  res.json(tournamentDetail(repo.getTournamentById(req.tournament.id), req.user));
});

export default router;
