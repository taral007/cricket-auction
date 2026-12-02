// ============================================================================
//  AUCTION ENGINE  —  the brain of the live auction.
//
//  Everything that decides what is legal (bids, budgets, timers, sold/unsold)
//  lives HERE, on the server. Browsers only draw what the server tells them,
//  so no owner can cheat by editing their screen, and every screen agrees.
// ============================================================================

export class Auction {
  /**
   * @param {object} cfg   { rules, squad, budgetPerTeam, teams, players }
   * @param {function} onChange  called with no args whenever state changes
   * @param {function} onResult  called with { playerId, outcome, teamId?, price? }
   *                             each time a player is sold or goes unsold
   *                             (used to save the result to the database)
   */
  constructor(cfg, onChange, onResult) {
    this.cfg = cfg;
    this.onChange = onChange || (() => {});
    this.onResult = onResult || (() => {});
    this._timer = null;
    this._reset();
  }

  _reset() {
    const { rules, squad, budgetPerTeam, teams, players } = this.cfg;
    this.rules = rules;
    this.squad = squad;
    this.budgetPerTeam = budgetPerTeam;

    // Teams -> working state. `preBought` lets players bought in earlier rounds
    // carry over, so purse and squad counts stay correct across category rounds.
    this.teams = teams.map((t) => {
      const pre = Array.isArray(t.preBought) ? t.preBought.map((b) => ({
        playerId: String(b.playerId), name: b.name, type: b.type,
        age: b.age, category: b.category, photoPath: b.photoPath, price: b.price,
      })) : [];
      const spent = pre.reduce((s, b) => s + (b.price || 0), 0);
      return {
        id: t.id,
        name: t.name,
        ownerName: t.ownerName,
        purse: budgetPerTeam - spent,
        bought: pre, // [{ playerId, name, type, age, category, photoPath, price }]
      };
    });

    // Players -> working state, each with a stable id
    this.players = players.map((p, i) => ({
      id: p.id != null ? String(p.id) : 'p' + (i + 1),
      name: p.name,
      age: p.age,
      type: p.type,
      category: p.category || null,
      photoPath: p.photoPath || null,
      status: 'pool', // 'pool' | 'current' | 'sold' | 'unsold'
      soldToTeamId: null,
      soldPrice: null,
    }));

    this.phase = 'lobby'; // 'lobby' | 'bidding' | 'between' | 'done'
    this.current = this._emptyCurrent();
    this.lastResult = null; // banner shown between players
    this.log = [];
    this._pushLog('Auction ready. ' + this.teams.length + ' teams, ' +
      this.players.length + ' players in the pool. Budget per team: ' +
      this.budgetPerTeam.toLocaleString() + ' points.');

    if (this._timer) { clearTimeout(this._timer); this._timer = null; }
  }

  _emptyCurrent() {
    return {
      playerId: null,
      currentBid: null,          // highest committed bid (null = no bids yet)
      highestBidderTeamId: null,
      bidCount: 0,
      deadline: null,            // epoch ms when the timer runs out
    };
  }

  // ---- derived numbers for a single team ------------------------------------

  _slotsFilled(team) { return team.bought.length; }

  // The most this team is allowed to bid on the CURRENT player, after keeping
  // back enough money (base price each) to still fill its minimum squad.
  _maxBidForTeam(team) {
    const filled = this._slotsFilled(team);
    if (filled >= this.squad.max) return 0; // squad already full
    const mandatoryAfterThis = Math.max(0, this.squad.min - (filled + 1));
    const reserve = mandatoryAfterThis * this.rules.basePrice;
    return Math.max(0, team.purse - reserve);
  }

  get _nextBidAmount() {
    if (this.current.currentBid == null) return this.rules.basePrice;
    return this.current.currentBid + this.rules.bidIncrement;
  }

  _canTeamBid(team) {
    if (this.phase !== 'bidding') return false;
    if (this._slotsFilled(team) >= this.squad.max) return false;
    if (this.current.highestBidderTeamId === team.id) return false; // already leading
    return this._nextBidAmount <= this._maxBidForTeam(team);
  }

  // ---- timer ----------------------------------------------------------------

  _arm(seconds) {
    if (this._timer) clearTimeout(this._timer);
    this.current.deadline = Date.now() + seconds * 1000;
    this._timer = setTimeout(() => this._resolveCurrent(), seconds * 1000);
  }

  // ---- admin actions --------------------------------------------------------

  start() {
    if (this.phase !== 'lobby') return { error: 'Auction already started.' };
    this._pushLog('🔨 Auction started.');
    return this._bringNextPlayer();
  }

  nextPlayer() {
    if (this.phase !== 'between' && this.phase !== 'lobby')
      return { error: 'Finish the current player first.' };
    return this._bringNextPlayer();
  }

  _bringNextPlayer() {
    const next = this.players.find((p) => p.status === 'pool');
    if (!next) {
      this.phase = 'done';
      this.current = this._emptyCurrent();
      if (this._timer) { clearTimeout(this._timer); this._timer = null; }
      this._pushLog('🏁 Auction complete — no players left.');
      this._changed();
      return { ok: true };
    }
    next.status = 'current';
    this.current = this._emptyCurrent();
    this.current.playerId = next.id;
    this.lastResult = null;
    this.phase = 'bidding';
    this._pushLog('▶️  Up next: ' + next.name + ' (' + next.type +
      ') — base price ' + this.rules.basePrice.toLocaleString());
    this._arm(this.rules.firstBidSeconds);
    this._changed();
    return { ok: true };
  }

  // Admin marks the current player unsold. Only allowed before any bid —
  // once there are bids the player belongs to the highest bidder.
  markUnsold() {
    if (this.phase !== 'bidding') return { error: 'No player is being auctioned.' };
    if (this.current.currentBid != null)
      return { error: 'Player already has bids — use "Sell Now" instead.' };
    this._resolveCurrent(true);
    return { ok: true };
  }

  // Admin finalises a sale early (player already has bids).
  sellNow() {
    if (this.phase !== 'bidding') return { error: 'No player is being auctioned.' };
    if (this.current.currentBid == null)
      return { error: 'No bids yet — nothing to sell.' };
    this._resolveCurrent();
    return { ok: true };
  }

  reset() {
    this._reset();
    this._changed();
    return { ok: true };
  }

  // ---- team action ----------------------------------------------------------

  bid(teamId) {
    const team = this.teams.find((t) => t.id === teamId);
    if (!team) return { error: 'Unknown team.' };
    if (this.phase !== 'bidding') return { error: 'Bidding is not open right now.' };
    if (this._slotsFilled(team) >= this.squad.max)
      return { error: 'Your squad is already full.' };
    if (this.current.highestBidderTeamId === team.id)
      return { error: 'You are already the highest bidder.' };

    const amount = this._nextBidAmount;
    if (amount > this._maxBidForTeam(team))
      return { error: 'That bid would leave you unable to fill your minimum squad.' };

    this.current.currentBid = amount;
    this.current.highestBidderTeamId = team.id;
    this.current.bidCount += 1;

    const player = this.players.find((p) => p.id === this.current.playerId);
    this._pushLog('💰 ' + team.name + ' bid ' + amount.toLocaleString() +
      ' for ' + (player ? player.name : 'player'));

    this._arm(this.rules.nextBidSeconds); // reset to the shorter timer
    this._changed();
    return { ok: true };
  }

  // ---- resolution -----------------------------------------------------------

  _resolveCurrent(forcedUnsold = false) {
    if (this._timer) { clearTimeout(this._timer); this._timer = null; }
    const player = this.players.find((p) => p.id === this.current.playerId);
    if (!player) return;

    if (!forcedUnsold && this.current.currentBid != null) {
      // SOLD
      const team = this.teams.find((t) => t.id === this.current.highestBidderTeamId);
      const price = this.current.currentBid;
      team.purse -= price;
      team.bought.push({ playerId: player.id, name: player.name, type: player.type,
        age: player.age, category: player.category, photoPath: player.photoPath, price });
      player.status = 'sold';
      player.soldToTeamId = team.id;
      player.soldPrice = price;
      this.lastResult = { playerId: player.id, name: player.name, outcome: 'sold',
        teamId: team.id, teamName: team.name, price };
      this._pushLog('✅ SOLD: ' + player.name + ' → ' + team.name + ' for ' +
        price.toLocaleString());
      this.onResult({ playerId: player.id, outcome: 'sold', teamId: team.id, price });
    } else {
      // UNSOLD
      player.status = 'unsold';
      this.lastResult = { playerId: player.id, name: player.name, outcome: 'unsold' };
      this._pushLog('❌ UNSOLD: ' + player.name);
      this.onResult({ playerId: player.id, outcome: 'unsold' });
    }

    this.current = this._emptyCurrent();
    const morePlayers = this.players.some((p) => p.status === 'pool');
    if (morePlayers && this.rules.betweenPlayerAutoAdvance) {
      this.phase = 'between';
      this._changed();
      setTimeout(() => this._bringNextPlayer(), 2500);
    } else if (morePlayers) {
      this.phase = 'between';
      this._changed();
    } else {
      this.phase = 'done';
      this._pushLog('🏁 Auction complete.');
      this._changed();
    }
  }

  // ---- housekeeping ---------------------------------------------------------

  _pushLog(msg) {
    const stamp = new Date().toLocaleTimeString('en-IN', { hour12: false });
    this.log.unshift('[' + stamp + '] ' + msg);
    if (this.log.length > 60) this.log.length = 60;
  }

  _changed() { this.onChange(); }

  // ---- snapshot sent to every browser ---------------------------------------

  snapshot() {
    const currentPlayer = this.current.playerId
      ? this.players.find((p) => p.id === this.current.playerId)
      : null;

    const teams = this.teams.map((t) => {
      const filled = this._slotsFilled(t);
      return {
        id: t.id,
        name: t.name,
        ownerName: t.ownerName,
        purse: t.purse,
        slotsFilled: filled,
        minRemaining: Math.max(0, this.squad.min - filled),
        maxRemaining: Math.max(0, this.squad.max - filled),
        maxBidNow: this._maxBidForTeam(t),
        canBid: this._canTeamBid(t),
        bought: t.bought,
      };
    });

    const counts = {
      total: this.players.length,
      sold: this.players.filter((p) => p.status === 'sold').length,
      unsold: this.players.filter((p) => p.status === 'unsold').length,
      pool: this.players.filter((p) => p.status === 'pool').length,
    };

    return {
      serverNow: Date.now(),
      phase: this.phase,
      rules: this.rules,
      squad: this.squad,
      budgetPerTeam: this.budgetPerTeam,
      current: {
        player: currentPlayer
          ? { id: currentPlayer.id, name: currentPlayer.name,
              age: currentPlayer.age, type: currentPlayer.type,
              category: currentPlayer.category, photoPath: currentPlayer.photoPath }
          : null,
        currentBid: this.current.currentBid,
        nextBidAmount: this._nextBidAmount,
        highestBidderTeamId: this.current.highestBidderTeamId,
        bidCount: this.current.bidCount,
        deadline: this.current.deadline,
      },
      lastResult: this.lastResult,
      teams,
      counts,
      log: this.log,
    };
  }
}
