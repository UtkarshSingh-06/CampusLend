import { useEffect, useRef } from 'react';

export default function StatusBadge({ status, animateKey }) {
  const ref = useRef(null);
  const prev = useRef(animateKey);

  useEffect(() => {
    if (animateKey !== prev.current && ref.current) {
      ref.current.classList.remove('badge--pop');
      void ref.current.offsetWidth;
      ref.current.classList.add('badge--pop');
      prev.current = animateKey;
    }
  }, [animateKey]);

  const label = String(status).replaceAll('_', ' ');

  return (
    <span ref={ref} className={`badge badge-${status}`}>
      {label}
    </span>
  );
}