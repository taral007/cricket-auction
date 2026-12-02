import { Router } from 'express';
import * as repo from '../repo.js';
import { hashPassword, verifyPassword, signToken, requireAuth } from '../auth.js';

const router = Router();

router.post('/register', (req, res) => {
  const { email, password, name } = req.body || {};
  if (!email || !password || !name)
    return res.status(400).json({ error: 'Name, email and password are all required.' });
  if (String(password).length < 6)
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  if (repo.getUserByEmail(email))
    return res.status(409).json({ error: 'An account with that email already exists.' });

  const user = repo.createUser({ email, name, passwordHash: hashPassword(password) });
  res.json({ token: signToken(user), user: repo.publicUser(user) });
});

router.post('/login', (req, res) => {
  const { identifier, email, password } = req.body || {};
  // Accept either an email or a username (team owners log in by username).
  const who = identifier || email || '';
  const user = repo.getUserByIdentifier(who);
  if (!user || !verifyPassword(password || '', user.password_hash))
    return res.status(401).json({ error: 'Wrong login or password.' });
  res.json({ token: signToken(user), user: repo.publicUser(user) });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: repo.publicUser(req.user) });
});

export default router;
