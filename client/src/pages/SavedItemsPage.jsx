import { useEffect, useState } from 'react';
import api, { getErrorMessage } from '../api/client.js';
import ItemCard from '../components/ItemCard.jsx';
import PageHeader from '../components/PageHeader.jsx';
import ErrorBanner from '../components/ErrorBanner.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { ItemGridSkeleton } from '../components/Skeleton.jsx';

export default function SavedItemsPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const load = async () => {
      try {
        const { data } = await api.get('/saved-items');
        setItems(data.data);
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  return (
    <section>
      <PageHeader title="Saved listings" subtitle="Items you bookmarked for later." />
      <ErrorBanner message={error} />
      {loading ? (
        <ItemGridSkeleton />
      ) : items.length === 0 ? (
        <EmptyState title="Nothing saved" description="Save a listing from Discover to find it here." actionLabel="Discover" actionTo="/items" />
      ) : (
        <div className="grid-discover">
          {items.map((item) => (
            <ItemCard key={item._id} item={item} />
          ))}
        </div>
      )}
    </section>
  );
}
