import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getErrorMessage } from '../api/client.js';
import PageHeader from '../components/PageHeader.jsx';
import ErrorBanner from '../components/ErrorBanner.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { ItemGridSkeleton } from '../components/Skeleton.jsx';

export default function PaymentsPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/payments')
      .then(({ data }) => setItems(data.data))
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  return (
    <section>
      <PageHeader title="Payments" subtitle="Deposits and rental fees for your loans." />
      <ErrorBanner message={error} />
      {loading ? (
        <ItemGridSkeleton count={2} />
      ) : items.length === 0 ? (
        <EmptyState title="No payments yet" description="Paid loans will show up here." />
      ) : (
        <ul style={{ listStyle: 'none', padding: 0 }}>
          {items.map((payment) => (
            <li key={payment._id} className="panel" style={{ marginBottom: '0.75rem' }}>
              <strong>${(payment.amountCents / 100).toFixed(2)}</strong> · {payment.status}
              <div>
                <Link to={`/payments/${payment._id}`}>View payment</Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
