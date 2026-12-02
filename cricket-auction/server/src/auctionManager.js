// ============================================================================
//  AUCTION MANAGER  —  keeps one running auction per LIVE tournament, builds it
//  from the database when the admin launches, and saves every result back.
// ============================================================================

import { Auction } from './auction.js';
import * as repo from './repo.js';

const live = new Map(); // tournamentId -> Auction
let io = null;

export function initManager(socketServer) { io = socketServer; }

export function roomName(tournamentId) { return 't:' + tournamentId; }

function broadcast(tournamentId) {
  if (io) io.to(roomName(tournamentId)).emit('state', live.get(tournamentId)?.snapshot());
}

// Build the engine config for ONE auction session.
//   poolPlayers  — players to actually auction this session (already filtered)
//   soldApproved — approved players already sold in earlier rounds (carried over
//                  so team budgets and squad counts stay correct)
function buildConfig(tournament, poolPlayers, teamsRows, soldApproved) {
  const teams = teamsRows.map((tm) => ({
    id: tm.id,
    name: tm.name,
    ownerName: tm.owner_email || 'Unassigned',
    preBought: soldApproved
      .filter((p) => p.sold_to_team_id === tm.id)
      .map((p) => ({
        playerId: p.id, name: p.name, type: p.type, age: p.age,
        category: p.category, photoPath: p.photo_path, price: p.sold_price,
      })),
  }));
  const players = poolPlayers.map((p) => ({
    id: p.id, name: p.name, age: p.age, type: p.type,
    category: p.category, photoPath: p.photo_path,
  }));
  return {
    rules: {
      basePrice: tournament.base_price,
      bidIncrement: tournament.bid_increment,
      firstBidSeconds: tournament.first_bid_seconds,
      nextBidSeconds: tournament.next_bid_seconds,
      betweenPlayerAutoAdvance: false,
    },
    squad: { min: tournament.squad_min, max: tournament.squad_max },
    budgetPerTeam: repo.budgetPerTeam(tournament),
    teams,
    players,
  };
}

// Admin launches an auction session.
//   opts.categories — only auction approved players in these grades
//                     (empty / omitted = every category).
//   opts.fresh      — true: wipe all prior auction progress and start over.
//                     false: keep players already sold in earlier rounds
//                     (budgets carry over) and auction the rest.
export function launch(tournament, opts = {}) {
  const { categories = [], fresh = false } = opts;
  const teamsRows = repo.listTeams(tournament.id);
  if (teamsRows.length === 0) return { error: 'Add at least one team before launching.' };
  if (repo.approvedPlayers(tournament.id).length === 0)
    return { error: 'Approve at least one player before launching.' };

  if (fresh) repo.resetAuctionForApproved(tournament.id);

  const approved = repo.approvedPlayers(tournament.id);
  const sel = categories && categories.length ? new Set(categories) : null;

  // Players to auction this session: in a selected category (or any), not already sold.
  const poolPlayers = approved.filter((p) =>
    p.auction_status !== 'sold' && (!sel || sel.has(p.category))
  );
  if (poolPlayers.length === 0)
    return { error: 'No available players in the selected category.' };

  // Re-pool them (so players left unsold in an earlier round get another chance).
  poolPlayers.forEach((p) => repo.setPlayerAuctionStatus(p.id, 'pool'));

  const soldApproved = approved.filter((p) => p.auction_status === 'sold');
  repo.updateTournament(tournament.id, { status: 'live' });

  const persist = (r) => {
    try {
      if (r.outcome === 'sold') repo.recordSale(Number(r.playerId), Number(r.teamId), r.price);
      else repo.recordUnsold(Number(r.playerId));
    } catch (e) {
      console.error('Failed to save auction result:', e.message);
    }
  };

  const auction = new Auction(
    buildConfig(tournament, poolPlayers, teamsRows, soldApproved),
    () => broadcast(tournament.id),
    persist
  );
  live.set(tournament.id, auction);
  broadcast(tournament.id);
  return { ok: true };
}

export function get(tournamentId) {
  return live.get(Number(tournamentId)) || null;
}

export function isLive(tournamentId) {
  return live.has(Number(tournamentId));
}
