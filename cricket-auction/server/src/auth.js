// ============================================================================
//  AUTH  —  password hashing (bcrypt) and login tokens (JWT).
// ============================================================================

import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { JWT_SECRET, TOKEN_TTL } from './config.js';
import { getUserById } from './repo.js';

export function hashPassword(plain) {
  return bcrypt.hashSync(plain, 10);
}
export function verifyPassword(plain, hash) {
  return bcrypt.compareSync(plain, hash);
}

export function signToken(user) {
  return jwt.sign({ uid: user.id }, JWT_SECRET, { expiresIn: TOKEN_TTL });
}

// Returns the user row for a token, or null.
export function userFromToken(token) {
  try {
    const { uid } = jwt.verify(token, JWT_SECRET);
    return getUserById(uid) || null;
  } catch {
    return null;
  }
}

// Express middleware: requires a valid "Authorization: Bearer <token>" header.
export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  const user = token ? userFromToken(token) : null;
  if (!user) return res.status(401).json({ error: 'Please log in.' });
  req.user = user;
  next();
}
