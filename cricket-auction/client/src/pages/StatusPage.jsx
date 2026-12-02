import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { apiPublicPost } from '../api.js';
import { formatPoints } from '../util.js';

const STATUS_LABEL = {
  pending: 'Awaiting review',
  approved: 'Approved',
  rejected: 'Not accepted',
};

export default function StatusPage() {
  const { code } = useParams();
  const [name, setName] = useState('');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function check(e) {
    e.preventDefault();
    setError(''); setBusy(true);
    try {
      setData(await apiPublicPost('/public/tournaments/' + code + '/status', { name }));
    } catch (err) { setError(err.message); setData(null); } finally { setBusy(false); }
  }

  return (
    <div className="authpage">
      <div className="authcard">
        <h1>🏏 Check your status</h1>
        <p className="authcard__sub">See where your registration stands.</p>

        <form onSubmit={check}>
          <label>Your full name
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Exactly as you registered" required />
          </label>
          {error && <div className="formerror">{error}</div>}
          <button className="btn btn--primary btn--full" disabled={busy}>{busy ? 'Checking…' : 'Check status'}</button>
        </form>

        {data && (
          <div className="statusresult">
            {data.results.length === 0 ? (
              <p className="muted">No registration found under that name. Check the spelling, or register first.</p>
            ) : data.results.map((r, i) => (
              <div key={i} className={'statuscard statuscard--' + r.status}>
                <div className="statuscard__name">{r.name} <small>· {r.type}{r.category ? ' · ' + r.category : ''}</small></div>
                <div className="statuscard__state">{STATUS_LABEL[r.status] || r.status}</div>
                {r.status === 'approved' && r.auctionStatus === 'sold' && (
                  <div className="statuscard__sold">🎉 Picked by <strong>{r.soldToTeam}</strong> for {formatPoints(r.soldPrice)}</div>
                )}
                {r.status === 'approved' && r.auctionStatus === 'unsold' && (
                  <div className="muted small">In the auction — unsold so far.</div>
                )}
                {r.status === 'approved' && r.auctionStatus === 'pool' && (
                  <div className="muted small">Approved — waiting for the auction.</div>
                )}
              </div>
            ))}
          </div>
        )}

        <div className="authswitch">
          <Link to={'/register/' + code}>← Back to registration</Link>
        </div>
      </div>
    </div>
  );
}
