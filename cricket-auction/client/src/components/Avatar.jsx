import { colorFor, initials } from '../util.js';

export default function Avatar({ name, size = 56 }) {
  return (
    <div
      className="avatar"
      style={{
        width: size,
        height: size,
        background: colorFor(name || '?'),
        fontSize: size * 0.4,
      }}
    >
      {initials(name || '?')}
    </div>
  );
}
