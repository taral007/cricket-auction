import { useEffect, useState } from 'react';
import { api } from '../api.js';
import CategoryBadge from './CategoryBadge.jsx';

// Shown to the admin before starting an auction (or before another round).
// Pick one or more categories to auction only those players; pick none to
// auction everyone still available.
export default function LaunchPanel({ tournamentId, fresh, onLaunched }) {
  const [detail, setDetail] = useState(null);
  const [selected, setSelected] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api('/tournaments/' + tournamentId).then(setDetail).catch((e) => setError(e.message));
  }, [tournamentId]);

  if (error) return <div className="center-card"><div className="formerror">{error}</div></div>;
  if (!detail) return <div className="center-msg">Loading players…</div>;

  // Players still available to auction (approved and not already sold).
  const available = detail.players.filter((p) => p.status === 'approved' && p.auctionStatus !== 'sold');
  const countFor = (cat) => available.filter((p) => p.category === cat).length;
  const categories = detail.playerCategories || [];

  const toggle = (c) =>
    setSelected((s) => (s.includes(c) ? s.filter((x) => x !== c) : [...s, c]));

  const selectedCount = selected.length
    ? available.filter((p) => selected.includes(p.category)).length
    : available.length;

  async function launch() {
    setError(''); setBusy(true);
    try {
      await api('/tournaments/' + tournamentId + '/launch', {
        method: 'POST',
        body: { categories: selected, fresh },
      });
      onLaunched();
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  }

  return (
    <div className="center-card launchpanel">
      <h2>{fresh ? 'Set up the auction' : 'Next round'}</h2>
      <p className="muted">
        Pick which categories to auction. Leave all unchecked to auction every
        available player.
      </p>

      <div className="catpick">
        {categories.map((c) => {
          const n = countFor(c);
          const on = selected.includes(c);
          return (
            <button
              key={c}
              type="button"
              className={'catpick__item' + (on ? ' is-on' : '') + (n === 0 ? ' is-empty' : '')}
              disabled={n === 0}
              onClick={() => toggle(c)}
            >
              <CategoryBadge category={c} size="lg" />
              <span className="catpick__count">{n} player{n === 1 ? '' : 's'}</span>
              <span className="catpick__check">{on ? '✓' : ''}</span>
            </button>
          );
        })}
      </div>

      {error && <div className="formerror">{error}</div>}

      <p className="muted small">
        This round will auction <strong>{selectedCount}</strong> player{selectedCount === 1 ? '' : 's'}
        {selected.length ? ' from ' + selected.join(', ') : ' (all available)'}.
      </p>

      <button className="btn btn--primary btn--xl" disabled={busy || selectedCount === 0} onClick={launch}>
        {busy ? 'Starting…' : 'Launch auction'}
      </button>
    </div>
  );
}
