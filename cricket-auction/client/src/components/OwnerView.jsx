import PlayerCard from './PlayerCard.jsx';
import StageInfo from './StageInfo.jsx';
import Avatar from './Avatar.jsx';
import CategoryBadge from './CategoryBadge.jsx';
import { formatPoints, TYPE_BADGE } from '../util.js';
import { SERVER_URL } from '../socket.js';

// Team-owner screen — single-view by design: the player on the block, your
// budget, and your squad. No other teams' purses. On phones it fills one screen
// and only the squad list scrolls as it fills up.
export default function OwnerView({ state, offset, teamsById, myTeamId, emit }) {
  const { phase, current } = state;
  const me = state.teams.find((t) => t.id === myTeamId);
  if (!me) return <div className="stage stage--msg">Team not found.</div>;

  const amLeading = current.highestBidderTeamId === myTeamId;
  const squadFull = me.maxRemaining === 0;

  let disabledReason = '';
  if (phase !== 'bidding') disabledReason = 'Bidding is closed right now.';
  else if (squadFull) disabledReason = 'Your squad is full.';
  else if (amLeading) disabledReason = 'You are the highest bidder.';
  else if (!me.canBid) disabledReason = 'Bidding higher would break your minimum-squad budget.';

  return (
    <div className="ownerview">
      <header className="ov-head">
        <div className="ov-head__team">
          <Avatar name={me.name} size={28} /> <span>{me.name}</span>
        </div>
        <div className="ov-head__stats">
          <div><small>Purse</small><strong>{formatPoints(me.purse)}</strong></div>
          <div><small>Bought</small><strong>{me.slotsFilled}</strong></div>
          <div><small>Need</small><strong>{me.minRemaining}</strong></div>
        </div>
      </header>

      <section className="panel--stage ov-stage">
        <PlayerCard player={current.player} />
        <StageInfo state={state} offset={offset} teamsById={teamsById} />

        <div className="bidbox">
          {amLeading && phase === 'bidding' && <div className="bidbox__leading">✓ You're the highest bidder</div>}
          <button
            className="btn btn--bid btn--xl"
            disabled={!me.canBid}
            onClick={() => emit('bid', { teamId: myTeamId })}
          >
            BID {formatPoints(current.nextBidAmount)}
            <small>+{formatPoints(state.rules.bidIncrement)}</small>
          </button>
          {!me.canBid && disabledReason && <div className="bidbox__reason">{disabledReason}</div>}
          {me.canBid && <div className="bidbox__max">Your max bid now: {formatPoints(me.maxBidNow)}</div>}
        </div>
      </section>

      <section className="ov-squad">
        <div className="ov-squad__h">My squad · {me.slotsFilled} bought · {me.maxRemaining} slots left</div>
        {me.bought.length === 0 ? (
          <p className="empty">Players you win will show up here.</p>
        ) : (
          <ul className="squadlist squadlist--detailed">
            {me.bought.map((b) => (
              <li key={b.playerId}>
                <div className="squadlist__who">
                  {b.photoPath
                    ? <img className="squadlist__photo" src={SERVER_URL + b.photoPath} alt={b.name} />
                    : <Avatar name={b.name} size={36} />}
                  <div className="squadlist__text">
                    <span className="squadlist__name">
                      {b.name} {b.category && <CategoryBadge category={b.category} />}
                    </span>
                    <small>{TYPE_BADGE[b.type] || ''} {b.type}{b.age ? ' · Age ' + b.age : ''}</small>
                  </div>
                </div>
                <strong>{formatPoints(b.price)}</strong>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
