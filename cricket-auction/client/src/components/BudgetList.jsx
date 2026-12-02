import Avatar from './Avatar.jsx';
import { formatPoints } from '../util.js';

// Compact "who has money left" list for the team-owner screen.
export default function BudgetList({ teams, myTeamId, leaderTeamId }) {
  return (
    <ul className="budgetlist">
      {teams.map((t) => (
        <li key={t.id} className={t.id === myTeamId ? 'is-me' : ''}>
          <span className="budgetlist__team">
            <Avatar name={t.name} size={24} />
            <span>
              {t.name}
              {t.id === myTeamId && <small> (you)</small>}
              {t.id === leaderTeamId && <span className="leadtag">leading</span>}
            </span>
          </span>
          <strong>{formatPoints(t.purse)}</strong>
        </li>
      ))}
    </ul>
  );
}
