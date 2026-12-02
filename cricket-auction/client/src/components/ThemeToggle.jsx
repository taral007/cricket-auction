import { useState } from 'react';
import { getTheme, setTheme } from '../theme.js';

export default function ThemeToggle() {
  const [theme, setThemeState] = useState(getTheme());
  const toggle = () => {
    const next = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    setThemeState(next);
  };
  return (
    <button className="btn btn--ghost btn--sm themetoggle" onClick={toggle}
      title={theme === 'light' ? 'Switch to dark' : 'Switch to light'}
      aria-label="Switch theme">
      {theme === 'light' ? '🌙' : '☀️'}
    </button>
  );
}
