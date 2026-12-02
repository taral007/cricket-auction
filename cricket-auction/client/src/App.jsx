import { Routes, Route, Navigate, Link, useNavigate } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import LoginPage from './pages/LoginPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import TournamentPage from './pages/TournamentPage.jsx';
import AuctionRoomPage from './pages/AuctionRoomPage.jsx';
import RegisterPlayerPage from './pages/RegisterPlayerPage.jsx';
import InvitePage from './pages/InvitePage.jsx';
import StatusPage from './pages/StatusPage.jsx';
import ThemeToggle from './components/ThemeToggle.jsx';

function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="center-msg">Loading…</div>;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function TopNav() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  if (!user) return null;
  return (
    <nav className="topnav">
      <Link to="/" className="topnav__brand">🏏 Cricket&nbsp;Auction</Link>
      <div className="topnav__right">
        <span className="topnav__user">
          {user.isSuper && <span className="leadtag">Master admin</span>}
          {user.name}
        </span>
        <ThemeToggle />
        <button className="btn btn--ghost btn--sm" onClick={() => { logout(); navigate('/login'); }}>
          Log out
        </button>
      </div>
    </nav>
  );
}

export default function App() {
  return (
    <>
      <TopNav />
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register/:code" element={<RegisterPlayerPage />} />
        <Route path="/status/:code" element={<StatusPage />} />
        <Route path="/invite/:token" element={<InvitePage />} />
        <Route path="/" element={<RequireAuth><DashboardPage /></RequireAuth>} />
        <Route path="/t/:id" element={<RequireAuth><TournamentPage /></RequireAuth>} />
        <Route path="/t/:id/auction" element={<RequireAuth><AuctionRoomPage /></RequireAuth>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
