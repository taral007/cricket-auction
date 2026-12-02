import { useEffect, useState } from 'react';

// Counts down to `deadline` (an epoch-ms value set by the server).
// `offset` corrects for any gap between this computer's clock and the server's.
export default function Timer({ deadline, offset = 0 }) {
  const [remaining, setRemaining] = useState(0);

  useEffect(() => {
    if (!deadline) { setRemaining(0); return; }
    const tick = () => {
      const ms = deadline - (Date.now() + offset);
      setRemaining(Math.max(0, ms));
    };
    tick();
    const id = setInterval(tick, 100);
    return () => clearInterval(id);
  }, [deadline, offset]);

  const seconds = remaining / 1000;
  const danger = seconds <= 3;

  return (
    <div className={'timer' + (danger ? ' timer--danger' : '')}>
      <div className="timer__num">{seconds.toFixed(1)}</div>
      <div className="timer__label">seconds</div>
    </div>
  );
}
