import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';

function roleLabels(r) {
  const out = [];
  if (r.isOwner) out.push('Owner');
  if (r.isAdmin && !r.isOwner) out.push('Admin');
  if (r.isTeamOwner) out.push('Team Owner');
  return out;
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const [tournaments, setTournaments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);

  // create form
  const [form, setForm] = useState({
    name: '', numTeams: 8, squadMin: 12, squadMax: 12, budgetPerSlot: 10000,
    basePrice: 2000, bidIncrement: 1000, firstBidSeconds: 15, nextBidSeconds: 10,
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  function load() {
    api('/tournaments').then((d) => setTournaments(d.tournaments)).finally(() => setLoading(false));
  }
  useEffect(load, []);

  async function create(e) {
    e.preventDefault();
    setError(''); setBusy(true);
    try {
      const d = await api('/tournaments', {
        method: 'POST',
        body: {
          ...form,
          numTeams: Number(form.numTeams), squadMin: Number(form.squadMin), squadMax: Number(form.squadMax),
          budgetPerSlot: Number(form.budgetPerSlot), basePrice: Number(form.basePrice),
          bidIncrement: Number(form.bidIncrement), firstBidSeconds: Number(form.firstBidSeconds),
          nextBidSeconds: Number(form.nextBidSeconds),
        },
      });
      navigate('/t/' + d.tournament.id);
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  const budgetPerTeam = Number(form.budgetPerSlot) * Number(form.squadMax);

  return (
    <div className="page">
      <div className="page__head">
        <div>
          <h1>Your tournaments</h1>
          <p className="muted" style={{ margin: '6px 0 0' }}>Create a league, set up teams and players, then run the auction live.</p>
        </div>
        <button className="btn btn--primary" onClick={() => setShowCreate((s) => !s)}>
          {showCreate ? 'Cancel' : '+ New tournament'}
        </button>
      </div>

      {showCreate && (
        <form className="card createform" onSubmit={create}>
          <h3>Create a tournament</h3>
          <label className="wide">Tournament name
            <input value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Corporate Premier League 2026" required />
          </label>
          <div className="grid3">
            <label>Number of teams
              <input type="number" min="1" value={form.numTeams} onChange={(e) => set('numTeams', e.target.value)} />
            </label>
            <label>Min players / team
              <input type="number" min="1" value={form.squadMin} onChange={(e) => set('squadMin', e.target.value)} />
            </label>
            <label>Max players / team
              <input type="number" min="1" value={form.squadMax} onChange={(e) => set('squadMax', e.target.value)} />
            </label>
            <label>Budget per player slot
              <input type="number" min="0" step="500" value={form.budgetPerSlot} onChange={(e) => set('budgetPerSlot', e.target.value)} />
            </label>
            <label>Base price
              <input type="number" min="0" step="500" value={form.basePrice} onChange={(e) => set('basePrice', e.target.value)} />
            </label>
            <label>Bid increment
              <input type="number" min="100" step="100" value={form.bidIncrement} onChange={(e) => set('bidIncrement', e.target.value)} />
            </label>
            <label>First-bid timer (sec)
              <input type="number" min="3" value={form.firstBidSeconds} onChange={(e) => set('firstBidSeconds', e.target.value)} />
            </label>
            <label>Next-bid timer (sec)
              <input type="number" min="3" value={form.nextBidSeconds} onChange={(e) => set('nextBidSeconds', e.target.value)} />
            </label>
          </div>
          <p className="muted">Each team's budget will be <strong>{budgetPerTeam.toLocaleString('en-IN')}</strong> points ({Number(form.budgetPerSlot).toLocaleString('en-IN')} × {form.squadMax}).</p>
          {error && <div className="formerror">{error}</div>}
          <button className="btn btn--primary" disabled={busy}>{busy ? 'Creating…' : 'Create tournament'}</button>
        </form>
      )}

      {loading ? (
        <p className="muted">Loading…</p>
      ) : tournaments.length === 0 ? (
        <div className="card empty-card">
          <p style={{ fontSize: '17px', fontWeight: 600 }}>Nothing here yet.</p>
          <p className="muted">Hit <strong>+ New tournament</strong> to create your first league — or if someone invited you as an admin or team owner, open their link to join.</p>
        </div>
      ) : (
        <div className="tourn-grid">
          {tournaments.map((t) => (
            <button key={t.id} className="tourn-card" onClick={() => navigate('/t/' + t.id)}>
              <div className="tourn-card__top">
                <h3>{t.name}</h3>
                <span className={'status status--' + t.status}>{t.status}</span>
              </div>
              <div className="tourn-card__roles">
                {roleLabels(t.myRole).map((l) => <span key={l} className="rolechip">{l}</span>)}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
