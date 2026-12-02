import PlayerCard from './PlayerCard.jsx';
import StageInfo from './StageInfo.jsx';
import TeamsTable from './TeamsTable.jsx';
import EventLog from './EventLog.jsx';

export default function AdminView({ state, offset, teamsById, emit, onAnotherRound }) {
  const { phase, current, counts } = state;
  const hasBids = current.currentBid != null;

  return (
    <div className="layout">
      <header className="topbar">
        <div className="topbar__title">🔨 Auctioneer Console</div>
        <div className="topbar__counts">
          <span>Pool: <strong>{counts.pool}</strong></span>
          <span className="ok">Sold: <strong>{counts.sold}</strong></span>
          <span className="muted">Unsold: <strong>{counts.unsold}</strong></span>
        </div>
        <button className="btn btn--ghost btn--sm" onClick={() => {
          if (confirm('Reset the whole auction and start over?')) emit('admin:reset');
        }}>Reset</button>
      </header>

      <main className="main">
        <section className="panel panel--stage">
          <PlayerCard player={current.player} />
          <StageInfo state={state} offset={offset} teamsById={teamsById} />

          <div className="controls">
            {phase === 'lobby' && (
              <button className="btn btn--primary btn--xl" onClick={() => emit('admin:start')}>
                ▶️ Start Auction
              </button>
            )}

            {phase === 'bidding' && (
              <>
                <button
                  className="btn btn--danger"
                  disabled={hasBids}
                  title={hasBids ? 'Player has bids — use Sell Now' : ''}
                  onClick={() => emit('admin:unsold')}
                >
                  Mark Unsold
                </button>
                <button
                  className="btn btn--primary"
                  disabled={!hasBids}
                  onClick={() => emit('admin:sellNow')}
                >
                  Sell Now
                </button>
              </>
            )}

            {phase === 'between' && (
              <button className="btn btn--primary btn--xl" onClick={() => emit('admin:next')}>
                Next Player →
              </button>
            )}

            {phase === 'done' && (
              <>
                <button className="btn btn--primary" onClick={onAnotherRound}>
                  + Another round (keep results)
                </button>
                <button className="btn btn--ghost" onClick={() => {
                  if (confirm('Reset EVERYTHING? All sold players and budgets will be cleared.')) emit('admin:reset');
                }}>
                  Reset all
                </button>
              </>
            )}
          </div>
        </section>

        <section className="panel">
          <h3 className="panel__h">All teams</h3>
          <TeamsTable teams={state.teams} leaderTeamId={current.highestBidderTeamId} />
        </section>
      </main>

      <aside className="sidebar">
        <EventLog log={state.log} />
      </aside>
    </div>
  );
}
