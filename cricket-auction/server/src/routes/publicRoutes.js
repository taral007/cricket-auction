import { Router } from 'express';
import * as repo from '../repo.js';
import { upload, publicPath } from '../uploads.js';
import { PLAYER_TYPES, PLAYER_CATEGORIES, TSHIRT_SIZES, DEFAULT_FOOD_OPTIONS } from '../config.js';

const router = Router();

// Minimal public info so the form can render (no private data).
router.get('/tournaments/:code', (req, res) => {
  const t = repo.getTournamentByCode(req.params.code);
  if (!t) return res.status(404).json({ error: 'Registration link not found.' });
  res.json({
    name: t.name,
    registrationOpen: repo.isRegistrationOpen(t),
    registrationDeadline: t.registration_deadline || null,
    playerTypes: PLAYER_TYPES,
    playerCategories: PLAYER_CATEGORIES,
    tshirtSizes: TSHIRT_SIZES,
    foodOptions: Array.isArray(t.food_options) && t.food_options.length
      ? t.food_options : [...DEFAULT_FOOD_OPTIONS],
    paymentQrPath: t.payment_qr_path || null, // shown so players can pay
  });
});

// Public info about an invite link, so the accept page can show what it's for
// before the person logs in. No sensitive data.
router.get('/invites/:token', (req, res) => {
  const inv = repo.getInviteByToken(req.params.token);
  if (!inv) return res.status(404).json({ error: 'This invite link is not valid.' });
  const t = repo.getTournamentById(inv.tournament_id);
  const team = inv.team_id ? repo.getTeam(inv.team_id) : null;
  res.json({
    valid: !!inv.active,
    kind: inv.kind, // 'admin' | 'team'
    tournamentName: t ? t.name : 'Tournament',
    teamName: team ? team.name : null,
  });
});

// Submit a registration. Photo optional.
router.post('/tournaments/:code/register', (req, res) => {
  const fields = upload.fields([
    { name: 'photo', maxCount: 1 },
    { name: 'paymentScreenshot', maxCount: 1 },
  ]);
  fields(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message });

    const t = repo.getTournamentByCode(req.params.code);
    if (!t) return res.status(404).json({ error: 'Registration link not found.' });
    if (!repo.isRegistrationOpen(t)) return res.status(403).json({ error: 'Registration is closed for this tournament.' });

    const { name, age, type, category, tshirtSize, foodPref, paymentPoc } = req.body || {};
    if (!name || !age || !type)
      return res.status(400).json({ error: 'Name, age and player type are required.' });
    if (!PLAYER_TYPES.includes(type))
      return res.status(400).json({ error: 'Invalid player type.' });
    if (category && !PLAYER_CATEGORIES.includes(category))
      return res.status(400).json({ error: 'Invalid category.' });
    if (tshirtSize && !TSHIRT_SIZES.includes(tshirtSize))
      return res.status(400).json({ error: 'Invalid t-shirt size.' });
    const foodOptions = Array.isArray(t.food_options) && t.food_options.length
      ? t.food_options : DEFAULT_FOOD_OPTIONS;
    if (foodPref && !foodOptions.includes(foodPref))
      return res.status(400).json({ error: 'Invalid food preference.' });
    const ageNum = Number(age);
    if (!Number.isFinite(ageNum) || ageNum < 10 || ageNum > 70)
      return res.status(400).json({ error: 'Please enter a valid age.' });

    const photoPath = publicPath(req.files?.photo?.[0]);
    const paymentScreenshotPath = publicPath(req.files?.paymentScreenshot?.[0]);

    // If the organiser set up a payment QR, payment proof is required.
    if (t.payment_qr_path) {
      if (!paymentPoc || !paymentPoc.trim())
        return res.status(400).json({ error: 'Payment POC is required.' });
      if (!paymentScreenshotPath)
        return res.status(400).json({ error: 'Payment confirmation screenshot is required.' });
    }

    repo.addPlayer({ tournamentId: t.id, name, age: ageNum, type, category: category || null,
      tshirtSize: tshirtSize || null, foodPref: foodPref || null, photoPath,
      paymentPoc: (paymentPoc || '').trim() || null, paymentScreenshotPath });
    res.json({ ok: true, message: 'Registration received! The organiser will review it.' });
  });
});

// Players check their own application status by name (no account needed).
router.post('/tournaments/:code/status', (req, res) => {
  const t = repo.getTournamentByCode(req.params.code);
  if (!t) return res.status(404).json({ error: 'Registration link not found.' });
  const name = String(req.body?.name || '').trim().toLowerCase();
  if (!name) return res.status(400).json({ error: 'Please enter your name.' });

  const teamName = (id) => { const tm = repo.getTeam(id); return tm ? tm.name : null; };
  const matches = repo.listPlayers(t.id).filter((p) => p.name.trim().toLowerCase() === name);
  res.json({
    tournamentName: t.name,
    results: matches.map((p) => ({
      name: p.name, type: p.type, category: p.category || null,
      status: p.status, auctionStatus: p.auction_status,
      soldToTeam: p.sold_to_team_id ? teamName(p.sold_to_team_id) : null,
      soldPrice: p.sold_price || null,
    })),
  });
});

export default router;
