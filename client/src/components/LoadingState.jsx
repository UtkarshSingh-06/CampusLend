import { ItemGridSkeleton } from './Skeleton.jsx';

export default function LoadingState({ label = 'Loading…', skeleton = false }) {
  if (skeleton) return <ItemGridSkeleton count={6} />;
  return (
    <div className="empty-state" role="status" aria-live="polite">
      <p className="muted">{label}</p>
    </div>
  );
}