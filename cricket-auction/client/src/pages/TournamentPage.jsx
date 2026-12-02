import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api, apiForm, apiDownload } from '../api.js';
import { SERVER_URL } from '../socket.js';
import Avatar from '../components/Avatar.jsx';
import CategoryBadge from '../components/CategoryBadge.jsx';
import { TYPE_BADGE, formatPoints } from '../util.js';

// ISO string -> value for <input type="datetime-local"> in the viewer's local time.
function toLocalInput(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d)) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) +
    'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
}

export default function TournamentPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [d, setD] = useState(null);
  const [error, setError] = useState('');
  const [inviteBox, setInviteBox] = useState(null);

  const load = () => api('/tournaments/' + id).then(setD).catch((e) => setError(e.message));
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [id]);

  const act = async (fn) => { setError(''); try { setD(await fn()); } catch (e) { setError(e.message); } };

  const makeInvite = async (body, label) => {
    setError('');
    try {
      const { token } = await api('/tournaments/' + id + '/invites', { method: 'POST', body });
      setInviteBox({ link: window.location.origin + '/invite/' + token, label });
    } catch (e) { setError(e.message); }
  };

  const uploadQr = async (file) => {
    setError('');
    try {
      const fd = new FormData();
      fd.append('qr', file);
      setD(await apiForm('/tournaments/' + id + '/payment-qr', fd));
    } catch (e) { setError(e.message); }
  };

  const dl = async (path, filename) => {
    setError('');
    try { await apiDownload('/tournaments/' + id + path, filename); }
    catch (e) { setError(e.message); }
  };

  if (error) return <div className="page"><div className="formerror">{error}</div></div>;
  if (!d) return <div className="center-msg">Loading…</div>;

  const { tournament: t, myRole, teams, players, playerTypes, counts, isAuctionRunning } = d;
  const isAdmin = myRole.isAdmin, isOwner = myRole.isOwner;
  const regUrl = window.location.origin + '/register/' + t.publicCode;

  return (
    <div className="page">
      <div className="page__head">
        <div>
          <button className="linkback" onClick={() => navigate('/')}>← All tournaments</button>
          <h1>{t.name} <span className={'status status--' + t.status}>{t.status}</span></h1>
        </div>
        <div className="headbtns">
          <button className="btn btn--primary" onClick={() => navigate('/t/' + id + '/auction')}>
            {isAuctionRunning ? 'Go to live auction →' : isAdmin ? 'Set up auction →' : 'Open auction room →'}
          </button>
        </div>
      </div>

      {error && <div className="formerror">{error}</div>}

      {inviteBox && (
        <section className="card invitebanner">
          <div className="invitebanner__body">
            <strong>Invite link ready — {inviteBox.label}</strong>
            <p className="muted small">Send this to the person. They open it, sign up or log in, and they're attached automatically. Single use.</p>
            <div className="copyrow">
              <input readOnly value={inviteBox.link} onFocus={(e) => e.target.select()} />
              <button className="btn btn--sm" onClick={() => navigator.clipboard?.writeText(inviteBox.link)}>Copy</button>
            </div>
          </div>
          <button className="btn btn--sm btn--ghost" onClick={() => setInviteBox(null)}>Dismiss</button>
        </section>
      )}

      <div className="console-grid">
        {/* ----- registration link ----- */}
        {isAdmin && (
          <section className="card">
            <h3>Player registration</h3>
            <p className="muted">Share this link so players can register themselves. New sign-ups appear in the approval queue below.</p>
            <div className="copyrow">
              <input readOnly value={regUrl} onFocus={(e) => e.target.select()} />
              <button className="btn btn--sm" onClick={() => navigator.clipboard?.writeText(regUrl)}>Copy</button>
            </div>
            <label className="toggle">
              <input type="checkbox" checked={t.registrationToggle}
                onChange={(e) => act(() => api('/tournaments/' + id, { method: 'PATCH', body: { registrationOpen: e.target.checked } }))} />
              Accept registrations
              <span className={'pill ' + (t.registrationOpen ? 'pill--ok' : 'pill--warn')} style={{ marginLeft: 8 }}>
                {t.registrationOpen ? 'open now' : 'closed'}
              </span>
            </label>
            <label>Close automatically at (optional)
              <div className="copyrow">
                <input type="datetime-local" value={toLocalInput(t.registrationDeadline)}
                  onChange={(e) => act(() => api('/tournaments/' + id, { method: 'PATCH', body: { registrationDeadline: e.target.value ? new Date(e.target.value).toISOString() : null } }))} />
                {t.registrationDeadline && (
                  <button className="btn btn--sm btn--ghost" onClick={() => act(() => api('/tournaments/' + id, { method: 'PATCH', body: { registrationDeadline: null } }))}>Clear</button>
                )}
              </div>
            </label>
            <div className="pillrow">
              <span className="pill pill--warn">{counts.pending} pending</span>
              <span className="pill pill--ok">{counts.approved} approved</span>
              <span className="pill">{counts.rejected} rejected</span>
            </div>

            <FoodOptionsEditor
              options={t.foodOptions || []}
              onSave={(foodOptions) => act(() => api('/tournaments/' + id, { method: 'PATCH', body: { foodOptions } }))}
            />

            <div className="qrblock">
              <strong className="muted small">Payment QR</strong>
              {t.paymentQrPath ? (
                <div className="qrblock__has">
                  <img className="payqr payqr--sm" src={SERVER_URL + t.paymentQrPath} alt="Payment QR" />
                  <div className="qrblock__btns">
                    <label className="btn btn--sm">Replace
                      <input type="file" accept="image/*" hidden onChange={(e) => e.target.files[0] && uploadQr(e.target.files[0])} />
                    </label>
                    <button className="btn btn--sm btn--ghost" onClick={() => act(() => api('/tournaments/' + id + '/payment-qr', { method: 'DELETE' }))}>Remove</button>
                  </div>
                </div>
              ) : (
                <label className="btn btn--sm">Upload payment QR
                  <input type="file" accept="image/*" hidden onChange={(e) => e.target.files[0] && uploadQr(e.target.files[0])} />
                </label>
              )}
              <p className="muted small">When set, players see this QR on the form and must submit a Payment POC + screenshot.</p>
            </div>
          </section>
        )}

        {/* ----- owner settings ----- */}
        {isOwner && (
          <OwnerSettings t={t}
            onSave={(body) => act(() => api('/tournaments/' + id, { method: 'PATCH', body }))}
            onInviteAdmin={() => makeInvite({ kind: 'admin' }, 'Tournament Admin')}
          />
        )}

        {/* ----- teams ----- */}
        <section className="card card--wide">
          <h3>Teams</h3>
          <TeamsManager teams={teams} isAdmin={isAdmin} budgetPerTeam={t.budgetPerTeam}
            onAdd={(name) => act(() => api('/tournaments/' + id + '/teams', { method: 'POST', body: { name } }))}
            onUpdate={(teamId, body) => act(() => api('/teams/' + teamId, { method: 'PATCH', body }))}
            onDelete={(teamId) => act(() => api('/teams/' + teamId, { method: 'DELETE' }))}
            onSetLogin={(teamId, body) => act(() => api('/teams/' + teamId + '/owner-login', { method: 'POST', body }))}
          />
        </section>

        {/* ----- players ----- */}
        <section className="card card--wide">
          <h3>Players {isAdmin ? '' : '(approved)'}</h3>
          <PlayersManager players={players} isAdmin={isAdmin} playerCategories={d.playerCategories || []}
            onSetStatus={(pid, status) => act(() => api('/players/' + pid, { method: 'PATCH', body: { status } }))}
            onSetCategory={(pid, category) => act(() => api('/players/' + pid, { method: 'PATCH', body: { category } }))}
          />
        </section>

        {/* ----- exports ----- */}
        {isAdmin && (
          <section className="card card--wide">
            <h3>Export</h3>
            <p className="muted small">Download the full player list, the auction results, or printable team sheets.</p>
            <div className="exportbtns">
              <button className="btn btn--sm" onClick={() => dl('/export/players.csv', 'players.csv')}>⬇ Players (CSV)</button>
              <button className="btn btn--sm" onClick={() => dl('/export/results.csv', 'results.csv')}>⬇ Results (CSV)</button>
              <button className="btn btn--sm btn--primary" onClick={() => dl('/export/team-sheets.pdf', 'team-sheets.pdf')}>⬇ Team sheets (PDF)</button>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

function OwnerSettings({ t, onSave, onInviteAdmin }) {
  const [adminEmail, setAdminEmail] = useState(t.adminEmail || '');
  const editable = t.status === 'setup';
  const [s, setS] = useState({
    squadMin: t.squadMin, squadMax: t.squadMax, budgetPerSlot: t.budgetPerSlot,
    basePrice: t.basePrice, bidIncrement: t.bidIncrement,
    firstBidSeconds: t.firstBidSeconds, nextBidSeconds: t.nextBidSeconds,
  });
  const set = (k, v) => setS((o) => ({ ...o, [k]: Number(v) }));

  return (
    <section className="card">
      <h3>Settings</h3>
      <label>Assigned admin (email)
        <div className="copyrow">
          <input value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} placeholder="admin@example.com" />
          <button className="btn btn--sm" onClick={() => onSave({ adminEmail })}>Save</button>
        </div>
      </label>
      <p className="muted small">Either type their email directly, or send an invite link — they click it, sign up, and become admin automatically.</p>
      <button className="btn btn--sm" onClick={onInviteAdmin}>🔗 Create admin invite link</button>

      {editable ? (
        <>
          <div className="grid2">
            <label>Min / team<input type="number" value={s.squadMin} onChange={(e) => set('squadMin', e.target.value)} /></label>
            <label>Max / team<input type="number" value={s.squadMax} onChange={(e) => set('squadMax', e.target.value)} /></label>
            <label>Budget / slot<input type="number" step="500" value={s.budgetPerSlot} onChange={(e) => set('budgetPerSlot', e.target.value)} /></label>
            <label>Base price<input type="number" step="500" value={s.basePrice} onChange={(e) => set('basePrice', e.target.value)} /></label>
            <label>Bid increment<input type="number" step="100" value={s.bidIncrement} onChange={(e) => set('bidIncrement', e.target.value)} /></label>
            <label>First timer<input type="number" value={s.firstBidSeconds} onChange={(e) => set('firstBidSeconds', e.target.value)} /></label>
            <label>Next timer<input type="number" value={s.nextBidSeconds} onChange={(e) => set('nextBidSeconds', e.target.value)} /></label>
          </div>
          <button className="btn btn--sm" onClick={() => onSave(s)}>Save settings</button>
        </>
      ) : (
        <p className="muted small">Budget per team: <strong>{formatPoints(t.budgetPerTeam)}</strong>. Rules lock once the tournament is live.</p>
      )}
    </section>
  );
}

function TeamsManager({ teams, isAdmin, budgetPerTeam, onAdd, onUpdate, onDelete, onSetLogin }) {
  const [newName, setNewName] = useState('');
  return (
    <div>
      <table className="datatable">
        <thead><tr><th>Team</th><th>Owner login (username)</th><th className="num">Bought</th><th className="num">Spent</th><th className="num">Purse left</th>{isAdmin && <th></th>}</tr></thead>
        <tbody>
          {teams.map((tm) => <TeamRow key={tm.id} tm={tm} isAdmin={isAdmin} onUpdate={onUpdate} onDelete={onDelete} onSetLogin={onSetLogin} />)}
        </tbody>
      </table>
      <p className="muted small">
        Each team's budget is {formatPoints(budgetPerTeam)} points. Give each team owner a
        <strong> username + password</strong> (via <em>Set login</em>) — they sign in with that, no email needed.
      </p>
      {isAdmin && (
        <div className="copyrow">
          <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="New team name" />
          <button className="btn btn--sm" disabled={!newName} onClick={() => { onAdd(newName); setNewName(''); }}>Add team</button>
        </div>
      )}
    </div>
  );
}

function TeamRow({ tm, isAdmin, onUpdate, onDelete, onSetLogin }) {
  const [mode, setMode] = useState(null); // null | 'rename' | 'login'
  const [name, setName] = useState(tm.name);
  const [username, setUsername] = useState(tm.ownerUsername || '');
  const [password, setPassword] = useState('');

  if (mode === 'rename') {
    return (
      <tr>
        <td><input value={name} onChange={(e) => setName(e.target.value)} /></td>
        <td colSpan={4} className="num">
          <button className="btn btn--sm btn--primary" onClick={() => { onUpdate(tm.id, { name }); setMode(null); }}>Save name</button>
        </td>
        <td><button className="btn btn--sm btn--ghost" onClick={() => setMode(null)}>Cancel</button></td>
      </tr>
    );
  }
  if (mode === 'login') {
    return (
      <tr>
        <td className="teamcell"><Avatar name={tm.name} size={24} /> {tm.name}</td>
        <td colSpan={4}>
          <div className="loginset">
            <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="username" autoCapitalize="none" />
            <input value={password} onChange={(e) => setPassword(e.target.value)} placeholder="password" />
            <button className="btn btn--sm btn--primary"
              disabled={!username || !password}
              onClick={() => { onSetLogin(tm.id, { username, password }); setPassword(''); setMode(null); }}>
              Save login
            </button>
          </div>
        </td>
        <td><button className="btn btn--sm btn--ghost" onClick={() => setMode(null)}>Cancel</button></td>
      </tr>
    );
  }
  return (
    <tr>
      <td className="teamcell"><Avatar name={tm.name} size={24} /> {tm.name}</td>
      <td>{tm.ownerUsername
        ? <code>{tm.ownerUsername}</code>
        : <span className="muted">— no login set —</span>}</td>
      <td className="num">{tm.boughtCount}</td>
      <td className="num">{formatPoints(tm.spent)}</td>
      <td className="num strong">{formatPoints(tm.purseLeft)}</td>
      {isAdmin && (
        <td className="rowbtns">
          <button className="btn btn--sm" onClick={() => { setUsername(tm.ownerUsername || ''); setPassword(''); setMode('login'); }}>
            {tm.ownerUsername ? 'Reset login' : 'Set login'}
          </button>
          <button className="btn btn--sm" onClick={() => { setName(tm.name); setMode('rename'); }}>Rename</button>
          <button className="btn btn--sm btn--ghost" onClick={() => { if (confirm('Delete ' + tm.name + '?')) onDelete(tm.id); }}>✕</button>
        </td>
      )}
    </tr>
  );
}

function PlayersManager({ players, isAdmin, playerCategories, onSetStatus, onSetCategory }) {
  const pending = players.filter((p) => p.status === 'pending');
  const approved = players.filter((p) => p.status === 'approved');
  const rejected = players.filter((p) => p.status === 'rejected');

  return (
    <div className="players">
      {isAdmin && (
        <>
          <h4 className="subh">Pending approval ({pending.length})</h4>
          {pending.length === 0
            ? <p className="muted small">Nothing waiting. New registrations show up here.</p>
            : <PlayersTable rows={pending} mode="pending" isAdmin={isAdmin} playerCategories={playerCategories}
                onSetStatus={onSetStatus} onSetCategory={onSetCategory} />}
        </>
      )}

      <h4 className="subh panel__h--mt">Approved ({approved.length})</h4>
      {approved.length === 0
        ? <p className="muted small">No approved players yet.</p>
        : <PlayersTable rows={approved} mode="approved" isAdmin={isAdmin} playerCategories={playerCategories}
            onSetStatus={onSetStatus} onSetCategory={onSetCategory} />}

      {isAdmin && rejected.length > 0 && (
        <details className="rejected">
          <summary>Rejected ({rejected.length})</summary>
          <PlayersTable rows={rejected} mode="rejected" isAdmin={isAdmin} playerCategories={playerCategories}
            onSetStatus={onSetStatus} onSetCategory={onSetCategory} />
        </details>
      )}
    </div>
  );
}

// Full-detail player table. Horizontal-scrolls on narrow screens.
function PlayersTable({ rows, mode, isAdmin, playerCategories, onSetStatus, onSetCategory }) {
  return (
    <div className="ptable-wrap">
      <table className="datatable ptable">
        <thead>
          <tr>
            <th>Player</th>
            <th>Age</th>
            <th>Type</th>
            <th>Category</th>
            <th>T-shirt</th>
            <th>Food</th>
            {isAdmin && <th>Txn ID / ref</th>}
            {isAdmin && <th>Proof</th>}
            <th>{mode === 'approved' ? 'Auction' : ''}</th>
            {isAdmin && <th></th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((p) => (
            <tr key={p.id}>
              <td>
                <div className="pcell">
                  {p.photoPath
                    ? <img className="pphoto" src={SERVER_URL + p.photoPath} alt={p.name} />
                    : <Avatar name={p.name} size={36} />}
                  <strong>{p.name}</strong>
                </div>
              </td>
              <td className="num">{p.age}</td>
              <td>{TYPE_BADGE[p.type] || ''} {p.type}</td>
              <td>
                {isAdmin ? (
                  <select className="catsel" value={p.category || ''} onChange={(e) => onSetCategory(p.id, e.target.value)}>
                    <option value="">—</option>
                    {playerCategories.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                ) : (p.category ? <CategoryBadge category={p.category} /> : <span className="muted">—</span>)}
              </td>
              <td>{p.tshirtSize || <span className="muted">—</span>}</td>
              <td>{p.foodPref || <span className="muted">—</span>}</td>
              {isAdmin && <td>{p.paymentPoc || <span className="muted">—</span>}</td>}
              {isAdmin && <td>{p.paymentScreenshotPath
                ? <a href={SERVER_URL + p.paymentScreenshotPath} target="_blank" rel="noreferrer">View ↗</a>
                : <span className="muted">—</span>}</td>}
              <td>
                {mode === 'approved' && (
                  p.auctionStatus === 'sold' ? <span className="pill pill--ok">sold · {formatPoints(p.soldPrice)}</span>
                  : p.auctionStatus === 'unsold' ? <span className="pill pill--warn">unsold</span>
                  : <span className="pill">in pool</span>
                )}
              </td>
              {isAdmin && (
                <td className="rowbtns">
                  {mode === 'pending' && <>
                    <button className="btn btn--sm btn--primary" onClick={() => onSetStatus(p.id, 'approved')}>Approve</button>
                    <button className="btn btn--sm btn--ghost" onClick={() => onSetStatus(p.id, 'rejected')}>Reject</button>
                  </>}
                  {mode === 'approved' && <button className="btn btn--sm btn--ghost" onClick={() => onSetStatus(p.id, 'rejected')}>Remove</button>}
                  {mode === 'rejected' && <button className="btn btn--sm" onClick={() => onSetStatus(p.id, 'approved')}>Restore</button>}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Admin editor for the tournament's food-preference options.
function FoodOptionsEditor({ options, onSave }) {
  const [text, setText] = useState((options || []).join(', '));
  const [open, setOpen] = useState(false);
  return (
    <div className="foodopts">
      <div className="foodopts__head">
        <span className="muted small">Food options: {(options || []).map((o) => <span key={o} className="pill">{o}</span>)}</span>
        <button className="btn btn--sm btn--ghost" onClick={() => { setText((options || []).join(', ')); setOpen((v) => !v); }}>
          {open ? 'Cancel' : 'Edit'}
        </button>
      </div>
      {open && (
        <div className="copyrow">
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Veg, Non-veg, Jain" />
          <button className="btn btn--sm btn--primary" onClick={() => {
            const opts = text.split(',').map((s) => s.trim()).filter(Boolean);
            if (opts.length) { onSave(opts); setOpen(false); }
          }}>Save</button>
        </div>
      )}
    </div>
  );
}
