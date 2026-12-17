export function ItemCardSkeleton() {
  return (
    <article className="tile item-tile" aria-hidden="true">
      <div className="skeleton" style={{ height: 140, borderRadius: 0 }} />
      <div className="body">
        <div className="skeleton" style={{ height: 14, marginBottom: 8 }} />
        <div className="skeleton" style={{ height: 14, width: '60%' }} />
      </div>
    </article>
  );
}

export function ItemGridSkeleton({ count = 6 }) {
  return (
    <div className="grid-discover">
      {Array.from({ length: count }).map((_, i) => (
        <ItemCardSkeleton key={i} />
      ))}
    </div>
  );
}