// ============================================================================
//  SERVER CONFIG  —  ports, secrets, and the DEFAULT rules used when someone
//  creates a new tournament. (Per-tournament values are stored in the database
//  and can be changed in the app; these are only the starting defaults.)
// ============================================================================

// PORT is set by the host in production (e.g. 80 on the EC2 box); 3001 locally.
export const SERVER_PORT = process.env.PORT || 3001;
export const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

// Used to sign login tokens. In production (AWS) set a real secret via the
// JWT_SECRET environment variable. The fallback is fine for local development.
export const JWT_SECRET = process.env.JWT_SECRET || 'dev-only-change-me-on-aws';
export const TOKEN_TTL = '7d';

// Player roles allowed in the registration form.
export const PLAYER_TYPES = ['Batsman', 'Bowler', 'All-rounder', 'Wicket-keeper'];

// Player skill grades (highest to lowest). Shown as a coloured badge.
export const PLAYER_CATEGORIES = ['A+', 'A', 'B', 'C', 'D'];

// T-shirt sizes offered on the registration form.
export const TSHIRT_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'];

// Default food-preference options for a new tournament. The admin can edit
// this list per tournament.
export const DEFAULT_FOOD_OPTIONS = ['Veg', 'Non-veg', 'Jain'];

// Defaults for a brand-new tournament (the IPL example lives here).
export const TOURNAMENT_DEFAULTS = {
  numTeams: 8,
  squadMin: 12,
  squadMax: 12,
  budgetPerSlot: 10000, // budget per team = budgetPerSlot * squadMax
  basePrice: 2000,
  bidIncrement: 1000,
  firstBidSeconds: 15,
  nextBidSeconds: 10,
};

// Demo accounts created by the seed so you can log in immediately.
export const DEMO_PASSWORD = 'password123';

// Master admin — a super-admin account with full control over every
// tournament. Created automatically on startup if missing. Override via
// environment variables in production.
export const MASTER_ADMIN_EMAIL = process.env.MASTER_ADMIN_EMAIL || 'tradewithtaral@gmail.com';
export const MASTER_ADMIN_PASSWORD = process.env.MASTER_ADMIN_PASSWORD || 'CricketAuction@2026';
export const MASTER_ADMIN_NAME = process.env.MASTER_ADMIN_NAME || 'Taral (Master Admin)';
