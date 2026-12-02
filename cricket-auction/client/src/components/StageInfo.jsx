import { formatPoints } from '../util.js';
import Timer from './Timer.jsx';

// The shared centre-of-screen block: shows either the live bid + timer,
// or the sold/unsold result banner, or a waiting message.
export default function StageInfo({ state, offset, teamsById }) {
  const { phase, current, lastResult } = state;

  if (phase === 'bidding' && current.player) {
    const leader = current.highestBidderTeamId
      ? teamsById[current.highestBidderTeamId]
      : null;
    return (
      <div className="stage">
        <div className="stage__bid">
          <div className="stage__label">
            {current.currentBid == null ? 'Base price' : 'Current bid'}
          </div>
          <div className="stage__amount">
            {formatPoints(current.currentBid == null ? state.rules.basePrice : current.currentBid)}
          </div>
          <div className="stage__leader">
            {leader ? <>Leading: <strong>{leader.name}</strong></> : 'No bids yet'}
          </div>
        </div>
        <Timer deadline={current.deadline} offset={offset} />
      </div>
    );
  }

  if (lastResult) {
    return (
      <div className={'banner banner--' + lastResult.outcome}>
        {lastResult.outcome === 'sold' ? (
          <>
            <div className="banner__big">SOLD</div>
            <div>{lastResult.name} → <strong>{lastResult.teamName}</strong></div>
            <div className="banner__price">{formatPoints(lastResult.price)} points</div>
          </>
        ) : (
          <>
            <div className="banner__big">UNSOLD</div>
            <div>{lastResult.name}</div>
          </>
        )}
      </div>
    );
  }

  if (phase === 'done') {
    return <div className="stage stage--msg">🏁 Auction complete.</div>;
  }

  return <div className="stage stage--msg">Waiting for the auction to start…</div>;
}
