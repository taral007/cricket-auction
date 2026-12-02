// Small shared helpers for the UI.

export function formatPoints(n) {
  if (n == null) return '—';
  return Number(n).toLocaleString('en-IN');
}

// Deterministic colour per name, so each player/team keeps the same avatar hue.
export function colorFor(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) % 360;
  return `hsl(${h}, 55%, 45%)`;
}

export function initials(name) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
}

export const TYPE_BADGE = {
  'Batsman': '🏏',
  'Bowler': '🎯',
  'All-rounder': '⭐',
  'Wicket-keeper': '🧤',
};

// Colour per skill grade, best (A+) to lowest (D).
export const CATEGORY_COLORS = {
  'A+': '#F5C04E', // gold
  'A':  '#2BD48E', // turf green
  'B':  '#5B9DFF', // blue
  'C':  '#8EA1C0', // muted
  'D':  '#6B7E9E', // slate
};
