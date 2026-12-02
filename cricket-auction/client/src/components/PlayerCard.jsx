import Avatar from './Avatar.jsx';
import CategoryBadge from './CategoryBadge.jsx';
import { TYPE_BADGE } from '../util.js';
import { SERVER_URL } from '../socket.js';

// The player currently on the auction block — photo shown large and prominent.
export default function PlayerCard({ player }) {
  if (!player) {
    return (
      <div className="playercard playercard--empty">
        <p>No player on the block yet.</p>
      </div>
    );
  }
  return (
    <div className="playercard playercard--hero">
      <div className="playercard__photowrap">
        {player.photoPath
          ? <img className="playercard__photo" src={SERVER_URL + player.photoPath} alt={player.name} />
          : <Avatar name={player.name} size={260} />}
        {player.category && (
          <span className="playercard__cat"><CategoryBadge category={player.category} size="lg" /></span>
        )}
      </div>
      <h2 className="playercard__name">{player.name}</h2>
      <div className="playercard__meta">
        <span className="chip">{TYPE_BADGE[player.type] || ''} {player.type}</span>
        <span className="chip chip--muted">Age {player.age}</span>
      </div>
    </div>
  );
}
