import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getErrorMessage } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import ItemCard from '../components/ItemCard.jsx';
import PageHeader from '../components/PageHeader.jsx';
import ErrorBanner from '../components/ErrorBanner.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { ItemGridSkeleton } from '../components/Skeleton.jsx';

export default function MyItemsPage() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/items/mine');
      setItems(data.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const toggleListed = async (id, isListed) => {
    try {
      await api.patch(`/items/${id}/listed`, { isListed });
      toast.success(isListed ? 'Item is listed again.' : 'Item hidden from Discover.');
      await load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <section>
      <PageHeader title="My items" subtitle="Control visibility and availability for items you lend." />
      <ErrorBanner message={error} />
      {loading ? (
        <ItemGridSkeleton />
      ) : items.length === 0 ? (
        <EmptyState
          title="No listings yet"
          description="List textbooks, tools, or lab gear you are willing to lend."
          actionLabel="List an item"
          actionTo="/items/new"
        />
      ) : (
        <div className="grid-discover">
          {items.map((item) => (
            <div key={item._id}>
              <ItemCard item={item} />
              <div className="loan-actions" style={{ marginTop: '0.5rem' }}>
                <Link to={`/items/${item._id}/edit`} className="btn alt small">
                  Edit
                </Link>
                <button
                  type="button"
                  className="btn alt small"
                  onClick={() => toggleListed(item._id, !item.isListed)}
                >
                  {item.isListed ? 'Unlist item' : 'List item'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}