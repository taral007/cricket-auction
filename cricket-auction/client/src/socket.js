import { io } from 'socket.io-client';

// In local development the client runs on :5173 and the server on :3001.
// In production the server also serves this built app, so API + websocket live
// on the SAME origin as the page — no hardcoded address needed.
export const SERVER_URL = import.meta.env.DEV ? 'http://localhost:3001' : window.location.origin;

let socket = null;

// Create (or recreate) the auction socket, authenticated with the login token.
export function connectSocket(token) {
  if (socket) socket.disconnect();
  socket = io(SERVER_URL, { auth: { token }, transports: ['websocket', 'polling'] });
  return socket;
}

export function getSocket() {
  return socket;
}
