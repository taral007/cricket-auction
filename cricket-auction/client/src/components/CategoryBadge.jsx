import { CATEGORY_COLORS } from '../util.js';

// Small coloured grade pill: A+, A, B, C, D.
export default function CategoryBadge({ category, size = 'sm' }) {
  if (!category) return null;
  return (
    <span
      className={'catbadge catbadge--' + size}
      style={{ background: CATEGORY_COLORS[category] || '#6b7280' }}
      title={'Category ' + category}
    >
      {category}
    </span>
  );
}
