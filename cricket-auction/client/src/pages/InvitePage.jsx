import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { apiPublic, api } from '../api.js';
import { useAuth } from '../auth.jsx';

// Lands here from an invite link. Shows what the invite is for, then lets the
// person log in or sign up (inline) and accept — attaching them to the role.
export default function InvitePage() {
  const { token } = useParams();
  const navigate = useNavigate();
  const { user, login, register } = useAuth();

  const [info, setInfo] = useState(null);
  const [loadErr, setLoadErr] = useState('');
  const [mode, setMode] = useState('login'); // login | register
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    apiPublic('/public/invites/' + token).then(setInfo).catch((e) => setLoadErr(e.message));
  }, [token]);

  const roleText = info
    ? (info.kind === 'admin' ? 'Admin' : 'Owner of ' + (info.teamName || 'a team'))
    : '';

  async function accept() {
    setError('');
    const r = await api('/invites/' + token + '/accept', { method: 'POST' });
    navigate('/t/' + r.tournamentId);
  }

  async function submitAuth(e) {
    e.preventDefault();
    setError(''); setBusy(true);
    try {
      if (mode === 'login') await login(email, password);
      else await register(name, email, password);
      await accept(); // auto-accept right after signing in
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  async function acceptAsCurrent() {
    setBusy(true);
    try { await accept(); }
    catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  if (loadErr) {
    return <div className="authpage"><div className="authcard"><h1>🏏</h1><p className="formerror">{loadErr}</p></div></div>;
  }
  if (!info) return <div className="center-msg">Loading invite…</div>;

  return (
    <div className="authpage">
      <div className="authcard">
        <h1>🏏 You're invited</h1>
        <p className="authcard__sub">
          Join <strong>{info.tournamentName}</strong> as <strong>{roleText}</strong>
        </p>

        {!info.valid ? (
          <p className="formerror">This invite link has already been used. Ask the organiser for a new one.</p>
        ) : user ? (
          <>
            <p className="muted">You're signed in as <strong>{user.email}</strong>.</p>
            {error && <div className="formerror">{error}</div>}
            <button className="btn btn--primary btn--full" disabled={busy} onClick={acceptAsCurrent}>
              {busy ? 'Joining…' : 'Accept & join as ' + roleText}
            </button>
          </>
        ) : (
          <>
            <p className="muted small">{mode === 'login' ? 'Log in to accept.' : 'Create an account to accept.'}</p>
            <form onSubmit={submitAuth}>
              {mode === 'register' && (
                <label>Name<input value={name} onChange={(e) => setName(e.target.value)} required /></label>
              )}
              <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
              <label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
              {error && <div className="formerror">{error}</div>}
              <button className="btn btn--primary btn--full" disabled={busy}>
                {busy ? 'Please wait…' : mode === 'login' ? 'Log in & accept' : 'Sign up & accept'}
              </button>
            </form>
            <div className="authswitch">
              {mode === 'login'
                ? <>No account? <button onClick={() => { setMode('register'); setError(''); }}>Sign up</button></>
                : <>Already have an account? <button onClick={() => { setMode('login'); setError(''); }}>Log in</button></>}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
