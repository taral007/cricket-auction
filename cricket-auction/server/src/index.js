// ============================================================================
//  SERVER  —  Express REST API + Socket.IO live auction, backed by SQLite.
// ============================================================================

import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { Server } from 'socket.io';

import { initSchema } from './db.js';
import { seed } from './seed.js';
import * as repo from './repo.js';
import { userFromToken } from './auth.js';
import * as auctionManager from './auctionManager.js';
import { SERVER_PORT } from './config.js';

import authRoutes from './routes/authRoutes.js';
import apiRoutes from './routes/apiRoutes.js';
import publicRoutes from './routes/publicRoutes.js';
import { UPLOADS_DIR } from './uploads.js';

import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { existsSync } from 'fs';

const __dirname = dirname(fileURLToPath(import.meta.url));
// The built front-end (created by `npm run build -w client`).
const CLIENT_DIST = join(__dirname, '..', '..', 'client', 'dist');

// Reflect the caller's origin. Same-origin in production (the server serves the
// app), and localhost:5173 in dev — either way this works without extra config.
// No `methods` restriction, so PATCH/DELETE (used for edits) are allowed.
const CORS_OPTS = { origin: true };

// ---- boot the database ----
initSchema();
seed();

// ---- http + express ----
const app = express();
app.use(cors(CORS_OPTS));
app.use(express.json());
app.use('/uploads', express.static(UPLOADS_DIR));

app.use('/api/auth', authRoutes);
app.use('/api/public', publicRoutes);
app.use('/api', apiRoutes);

// ---- serve the built front-end (production single-box deploy) ----
if (existsSync(CLIENT_DIST)) {
  app.use(express.static(CLIENT_DIST));
  // Client-side routing: send index.html for any non-API, non-upload path.
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) return next();
    res.sendFile(join(CLIENT_DIST, 'index.html'));
  });
} else {
  app.get('/', (_req, res) =>
    res.send('Cricket Auction API is running. Build the client (npm run build -w client) to serve the app here.'));
}

const httpServer = createServer(app);
const io = new Server(httpServer, { cors: CORS_OPTS });
auctionManager.initManager(io);

// ---- socket auth: attach the logged-in user from the handshake token ----
io.use((socket, next) => {
  const token = socket.handshake.auth?.token;
  socket.user = token ? userFromToken(token) : null;
  next(); // connection allowed; privileged actions are checked per-event
});

io.on('connection', (socket) => {
  const send = (ev, payload) => socket.emit(ev, payload);
  const err = (msg) => socket.emit('actionError', msg);

  socket.on('joinAuction', ({ tournamentId } = {}) => {
    if (!socket.user) return err('Please log in to join the auction.');
    const t = repo.getTournamentById(Number(tournamentId));
    if (!t) return err('Tournament not found.');
    const role = repo.roleFor(socket.user, t);
    if (!role.isOwner && !role.isAdmin && !role.isTeamOwner)
      return err('You are not part of this tournament.');

    socket.data.tournamentId = t.id;
    socket.data.role = role;
    socket.join(auctionManager.roomName(t.id));

    send('joined', {
      tournamentName: t.name,
      role,
      isRunning: auctionManager.isLive(t.id),
    });
    const auction = auctionManager.get(t.id);
    if (auction) send('state', auction.snapshot());
    else send('notRunning', true);
  });

  const asAdmin = (fn) => () => {
    const { tournamentId, role } = socket.data || {};
    if (!role?.isAdmin) return err('Admins only.');
    const auction = auctionManager.get(tournamentId);
    if (!auction) return err('The auction has not been launched yet.');
    const r = fn(auction, tournamentId);
    if (r && r.error) err(r.error);
  };

  socket.on('admin:start', asAdmin((a) => a.start()));
  socket.on('admin:next', asAdmin((a) => a.nextPlayer()));
  socket.on('admin:unsold', asAdmin((a) => a.markUnsold()));
  socket.on('admin:sellNow', asAdmin((a) => a.sellNow()));

  // Reset = wipe ALL auction progress and re-pool every approved player.
  socket.on('admin:reset', () => {
    const { tournamentId, role } = socket.data || {};
    if (!role?.isAdmin) return err('Admins only.');
    const t = repo.getTournamentById(tournamentId);
    if (t) {
      const r = auctionManager.launch(t, { fresh: true });
      if (r && r.error) err(r.error);
    }
  });

  socket.on('bid', () => {
    const { tournamentId, role } = socket.data || {};
    if (!role?.ownedTeamIds?.length) return err('Only an assigned team owner can bid.');
    const auction = auctionManager.get(tournamentId);
    if (!auction) return err('The auction is not running.');
    const r = auction.bid(role.ownedTeamIds[0]);
    if (r && r.error) err(r.error);
  });
});

httpServer.listen(SERVER_PORT, () => {
  const servingApp = existsSync(CLIENT_DIST);
  console.log('✅ Cricket Auction server listening on port ' + SERVER_PORT);
  if (servingApp) console.log('   Serving the app + API from this one server.');
  else console.log('   API only (client build not found).');
});
