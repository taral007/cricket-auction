import { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { connectSocket, getSocket } from '../socket.js';
import { useAuth } from '../auth.jsx';
import AdminView from '../components/AdminView.jsx';
import OwnerView from '../components/OwnerView.jsx';
import LaunchPanel from '../components/LaunchPanel.jsx';

export default function AuctionRoomPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { token } = useAuth();

  const [state, setState] = useState(null);
  const [role, setRole] = useState(null);
  const [running, setRunning] = useState(false);
  const [offset, setOffset] = useState(0);
  const [toast, setToast] = useState('');
  const [joinError, setJoinError] = useState('');
  const [roundSetup, setRoundSetup] = useState(false); // admin setting up another round
  const toastTimer = useRef(null);

  useEffect(() => {
    const s = connectSocket(token());
    const join = () => s.emit('joinAuction', { tournamentId: Number(id) });
    s.on('connect', join);
    if (s.connected) join();

    s.on('joined', (d) => { setRole(d.role); setRunning(d.isRunning); setJoinError(''); });
    s.on('state', (snap) => {
      if (!snap) return;
      setState(snap);
      setRunning(true);
      setRoundSetup(false); // a fresh snapshot means a round is live again
      setOffset(snap.serverNow - Date.now());
    });
    s.on('notRunning', () => { setRunning(false); setState(null); });
    s.on('actionError', (msg) => {
      setToast(msg);
      clearTimeout(toastTimer.current);
      toastTimer.current = setTimeout(() => setToast(''), 3500);
      if (/not part of|log in/i.test(msg)) setJoinError(msg);
    });

    return () => { s.disconnect(); };
    // eslint-disable-next-line
  }, [id]);

  const emit = (ev, payload) => getSocket()?.emit(ev, payload);
  const teamsById = {};
  if (state) state.teams.forEach((t) => { teamsById[t.id] = t; });

  function renderBody() {
    if (joinError) return <div className="center-msg">{joinError}</div>;
    if (!role) return <div className="center-msg">Joining the auction…</div>;

    // Admin is explicitly setting up another round (keeps previous results).
    if (role.isAdmin && roundSetup) {
      return <LaunchPanel tournamentId={id} fresh={false} onLaunched={() => setRoundSetup(false)} />;
    }

    // No live auction yet.
    if (!state) {
      if (role.isAdmin) {
        return <LaunchPanel tournamentId={id} fresh={true} onLaunched={() => {}} />;
      }
      return (
        <div className="center-card">
          <h2>Auction not started yet</h2>
          <p className="muted">Waiting for the admin to launch the auction. This screen updates automatically.</p>
        </div>
      );
    }

    // Live auction.
    if (role.isAdmin) {
      return <AdminView state={state} offset={offset} teamsById={teamsById} emit={emit}
        onAnotherRound={() => setRoundSetup(true)} />;
    }
    return <OwnerView state={state} offset={offset} teamsById={teamsById}
      myTeamId={role.ownedTeamIds[0]} emit={emit} />;
  }

  return (
    <div className="auctionroom">
      {toast && <div className="toast">{toast}</div>}
      {role?.isAdmin && (
        <div className="roomtop">
          <button className="linkback" onClick={() => navigate('/t/' + id)}>← Back to console</button>
        </div>
      )}
      {renderBody()}
    </div>
  );
}
