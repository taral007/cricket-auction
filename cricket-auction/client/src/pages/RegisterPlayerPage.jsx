import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { apiPublic, apiForm } from '../api.js';
import { SERVER_URL } from '../socket.js';

export default function RegisterPlayerPage() {
  const { code } = useParams();
  const [info, setInfo] = useState(null);
  const [loadErr, setLoadErr] = useState('');
  const [form, setForm] = useState({ name: '', age: '', type: '', category: '', tshirtSize: '', foodPref: '', paymentPoc: '' });
  const [photo, setPhoto] = useState(null);
  const [paymentScreenshot, setPaymentScreenshot] = useState(null);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  useEffect(() => {
    apiPublic('/public/tournaments/' + code)
      .then((d) => {
        setInfo(d);
        setForm((f) => ({
          ...f,
          type: d.playerTypes?.[0] || '',
          tshirtSize: d.tshirtSizes?.[0] || '',
          foodPref: d.foodOptions?.[0] || '',
        }));
      })
      .catch((e) => setLoadErr(e.message));
    // eslint-disable-next-line
  }, [code]);

  async function submit(e) {
    e.preventDefault();
    setError(''); setBusy(true);
    try {
      const fd = new FormData();
      fd.append('name', form.name);
      fd.append('age', form.age);
      fd.append('type', form.type);
      fd.append('tshirtSize', form.tshirtSize);
      fd.append('foodPref', form.foodPref);
      fd.append('paymentPoc', form.paymentPoc);
      if (photo) fd.append('photo', photo);
      if (paymentScreenshot) fd.append('paymentScreenshot', paymentScreenshot);
      await apiForm('/public/tournaments/' + code + '/register', fd);
      setDone(true);
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  if (loadErr) return <div className="authpage"><div className="authcard"><h1>🏏</h1><p className="formerror">{loadErr}</p></div></div>;
  if (!info) return <div className="center-msg">Loading…</div>;

  return (
    <div className="authpage">
      <div className="authcard">
        <h1>🏏 {info.name}</h1>
        <p className="authcard__sub">Player registration</p>

        {done ? (
          <div className="success">
            <div className="success__big">✓ Registered!</div>
            <p>Thanks{form.name ? ', ' + form.name : ''}. The organiser will review your registration before the auction.</p>
            <div className="authswitch"><Link to={'/status/' + code}>Check your status later →</Link></div>
            <button className="btn" onClick={() => { setDone(false); setForm({ name: '', age: '', type: info.playerTypes[0], tshirtSize: info.tshirtSizes?.[0] || '', foodPref: info.foodOptions?.[0] || '', paymentPoc: '' }); setPhoto(null); setPaymentScreenshot(null); }}>
              Register another player
            </button>
          </div>
        ) : !info.registrationOpen ? (
          <>
            <p className="formerror">Registration is closed for this tournament.</p>
            <div className="authswitch"><Link to={'/status/' + code}>Already registered? Check your status →</Link></div>
          </>
        ) : (
          <form onSubmit={submit}>
            {info.registrationDeadline && (
              <p className="muted small" style={{ marginTop: -6, marginBottom: 14 }}>
                Registration closes {new Date(info.registrationDeadline).toLocaleString()}.
              </p>
            )}
            <label>Full name
              <input value={form.name} onChange={(e) => set('name', e.target.value)} required />
            </label>
            <label>Age
              <input type="number" min="10" max="70" value={form.age} onChange={(e) => set('age', e.target.value)} required />
            </label>
            <label>Player type
              <select value={form.type} onChange={(e) => set('type', e.target.value)} required>
                {info.playerTypes.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </label>
            <label>T-shirt size
              <select value={form.tshirtSize} onChange={(e) => set('tshirtSize', e.target.value)} required>
                {(info.tshirtSizes || []).map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
            <label>Food preference
              <select value={form.foodPref} onChange={(e) => set('foodPref', e.target.value)} required>
                {(info.foodOptions || []).map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </label>
            <label>Photo (optional)
              <input type="file" accept="image/*" onChange={(e) => setPhoto(e.target.files[0] || null)} />
            </label>

            {info.paymentQrPath && (
              <div className="paysection">
                <h3 className="paysection__h">Payment</h3>
                <p className="muted small">Scan the code below to pay the registration fee, then fill in the details.</p>
                <img className="payqr" src={SERVER_URL + info.paymentQrPath} alt="Payment QR code" />
                <label>Transaction ID / reference
                  <input value={form.paymentPoc} onChange={(e) => set('paymentPoc', e.target.value)}
                    placeholder="e.g. UPI / UTR reference number" required />
                </label>
                <label>Payment confirmation screenshot
                  <input type="file" accept="image/*" onChange={(e) => setPaymentScreenshot(e.target.files[0] || null)} required />
                </label>
              </div>
            )}

            {error && <div className="formerror">{error}</div>}
            <button className="btn btn--primary btn--full" disabled={busy}>{busy ? 'Submitting…' : 'Submit registration'}</button>
          </form>
        )}
      </div>
    </div>
  );
}
