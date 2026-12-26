import { useEffect, useState } from 'react';
import api, { getErrorMessage } from '../api/client.js';
import PageHeader from '../components/PageHeader.jsx';
import ErrorBanner from '../components/ErrorBanner.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { ItemGridSkeleton } from '../components/Skeleton.jsx';

export default function NotificationsPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/notifications');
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

  const markAll = async () => {
    await api.post('/notifications/read-all');
    await load();
  };

  return (
    <section>
      <PageHeader title="Notifications" subtitle="Loan updates, messages, and reminders." />
      <ErrorBanner message={error} />
      <button type="button" className="btn alt small" onClick={markAll}>
        Mark all read
      </button>
      {loading ? (
        <ItemGridSkeleton count={2} />
      ) : items.length === 0 ? (
        <EmptyState title="No notifications" description="You are all caught up." />
      ) : (
        <ul style={{ listStyle: 'none', padding: 0 }}>
          {items.map((item) => (
            <li key={item._id} className="panel" style={{ marginTop: '0.75rem' }}>
              <strong>{item.title}</strong>
              <p className="muted">{item.body}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
