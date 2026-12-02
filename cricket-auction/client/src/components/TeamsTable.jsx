import Avatar from './Avatar.jsx';
import { formatPoints } from '../util.js';

// Table of every team's money + squad. Used on the admin screen, and on the
// owner screen to watch rivals' available purse.
export default function TeamsTable({ teams, highlightTeamId, leaderTeamId }) {
  return (
    <table className="teamstable">
      <thead>
        <tr>
          <th>Team</th>
          <th className="num">Purse left</th>
          <th className="num">Max bid now</th>
          <th className="num">Bought</th>
          <th className="num">Need (min)</th>
        </tr>
      </thead>
      <tbody>
        {teams.map((t) => (
          <tr key={t.id} className={t.id === highlightTeamId ? 'is-me' : ''}>
            <td className="teamcell">
              <Avatar name={t.name} size={28} />
              <span>
                {t.name}
                {t.id === leaderTeamId && <span className="leadtag">leading</span>}
              </span>
            </td>
            <td className="num strong">{formatPoints(t.purse)}</td>
            <td className="num">{formatPoints(t.maxBidNow)}</td>
            <td className="num">{t.slotsFilled}</td>
            <td className="num">{t.minRemaining}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
