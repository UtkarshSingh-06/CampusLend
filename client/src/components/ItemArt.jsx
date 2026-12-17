import { useState } from 'react';
import { resolveItemImageUrl } from '../utils/itemImage.js';

const CATEGORY_META = {
  textbook: { label: 'Textbook', accent: '#2b2bff', icon: 'book' },
  electronics: { label: 'Electronics', accent: '#5c5cff', icon: 'chip' },
  tools: { label: 'Tools', accent: '#14142b', icon: 'wrench' },
  lab: { label: 'Lab gear', accent: '#3ecf8e', icon: 'flask' },
  camera: { label: 'Camera', accent: '#ff6b6b', icon: 'camera' },
  other: { label: 'Other', accent: '#ffc93c', icon: 'box' },
};

function CategorySvg({ category, title }) {
  const meta = CATEGORY_META[category] || CATEGORY_META.other;
  const ink = '#14142b';

  return (
    <svg
      viewBox="0 0 400 280"
      role="img"
      aria-label={title ? `Illustration for ${title}` : `${meta.label} item`}
      className="item-art__svg"
    >
      <rect width="400" height="280" fill={meta.accent} opacity="0.12" />
      <rect x="16" y="16" width="368" height="248" rx="16" fill="#fff" stroke={ink} strokeWidth="3" />
      {meta.icon === 'book' && (
        <>
          <path d="M120 80h160v120H120z" fill={meta.accent} />
          <path d="M136 96h48v88h-48zm80 0h48v88h-48z" fill="#eef0ff" stroke={ink} strokeWidth="2" />
        </>
      )}
      {meta.icon === 'chip' && (
        <>
          <rect x="140" y="100" width="120" height="80" rx="8" fill={meta.accent} stroke={ink} strokeWidth="2" />
          <path d="M140 116h-20M140 140h-20M140 164h-20M260 116h20M260 140h20M260 164h20" stroke={ink} strokeWidth="3" />
        </>
      )}
      {meta.icon === 'wrench' && (
        <path
          d="M260 95c-8-14-26-20-40-12-14 8-20 26-12 40 3 5 8 9 14 11l-45 45 18 18 45-45c3 6 8 11 14 14 14 8 32 2 40-12 8-14 2-32-12-40-3-2-7-3-11-4l-21 21-12-12 21-21z"
          fill={meta.accent}
          stroke={ink}
          strokeWidth="2"
        />
      )}
      {meta.icon === 'flask' && (
        <>
          <path d="M185 78h30v40l40 75a25 25 0 01-22 37h-66a25 25 0 01-22-37l40-75V78z" fill="#eef0ff" stroke={ink} strokeWidth="2" />
          <ellipse cx="200" cy="78" rx="22" ry="8" fill={meta.accent} stroke={ink} strokeWidth="2" />
        </>
      )}
      {meta.icon === 'camera' && (
        <>
          <rect x="115" y="100" width="170" height="100" rx="12" fill={meta.accent} stroke={ink} strokeWidth="2" />
          <circle cx="200" cy="150" r="28" fill="#eef0ff" stroke={ink} strokeWidth="2" />
          <rect x="175" y="88" width="50" height="20" rx="4" fill={ink} />
        </>
      )}
      {meta.icon === 'box' && (
        <path d="M120 110l80-40 80 40v80l-80 40-80-40v-80z" fill={meta.accent} stroke={ink} strokeWidth="2" />
      )}
      <text x="200" y="238" textAnchor="middle" fontFamily="Figtree, sans-serif" fontSize="14" fill={ink}>
        {meta.label}
      </text>
    </svg>
  );
}

/**
 * Item visual: optional photo URL, otherwise category illustration.
 */
export default function ItemArt({ category = 'other', title = '', imageUrl, className = '' }) {
  const [failed, setFailed] = useState(false);
  const photoUrl = resolveItemImageUrl(imageUrl);
  const showPhoto = Boolean(photoUrl) && !failed;

  return (
    <figure className={`item-art ${className}`.trim()}>
      {showPhoto ? (
        <img
          src={photoUrl}
          alt=""
          className="item-art__photo"
          loading="lazy"
          onError={() => setFailed(true)}
        />
      ) : (
        <CategorySvg category={category} title={title} />
      )}
    </figure>
  );
}