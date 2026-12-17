import { useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import api, { getErrorMessage } from '../api/client.js';
import PageHeader from '../components/PageHeader.jsx';
import ErrorBanner from '../components/ErrorBanner.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { ItemGridSkeleton } from '../components/Skeleton.jsx';

const CHART_ULTRA = '#2b2bff';
const CHART_GRID = '#c8ccee';
const CHART_TICK = '#5c5c7a';

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await api.get('/dashboard/analytics');
        setData(res.data.data);
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  if (loading) return <ItemGridSkeleton count={2} />;
  if (error) {
    return (
      <section>
        <PageHeader title="Dashboard" />
        <ErrorBanner message={error} hint="Log in again if your session expired." />
      </section>
    );
  }
  if (!data) return null;

  const rep = data.reputation;

  return (
    <section>
      <PageHeader
        title="Dashboard"
        subtitle="Lending activity, outstanding loans, and reputation at a glance."
      />
      <div className="stats-row">
        <StatCard label="Average rating" value={rep.averageRating?.toFixed(1) ?? '—'} />
        <StatCard label="Completed loans" value={rep.completedLoans} />
        <StatCard
          label="On-time returns"
          value={rep.onTimeReturnRate != null ? `${Math.round(rep.onTimeReturnRate * 100)}%` : '—'}
        />
        <StatCard
          label="Approval rate"
          value={rep.ownerApprovalRate != null ? `${Math.round(rep.ownerApprovalRate * 100)}%` : '—'}
        />
      </div>

      <ChartCard title="Items lent over time" data={data.lending.itemsLentOverTime} xKey="period" />
      <ChartCard
        title="Most requested items"
        data={data.lending.mostRequestedItems.map((r) => ({ name: r.title, count: r.requests }))}
        xKey="name"
      />

      <div className="panel">
        <h2>Borrowing overview</h2>
        {data.borrowing?.length ? (
          <ul>
            {data.borrowing.map((row) => (
              <li key={row.status}>
                {row.status}: {row.count}
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">No borrowing history yet.</p>
        )}
      </div>

      <div className="panel">
        <h2>Outstanding loans</h2>
        <p>
          As borrower: <strong>{data.outstanding.asBorrower}</strong> · As lender:{' '}
          <strong>{data.outstanding.asLender}</strong>
        </p>
        {data.overdue.length > 0 ? (
          <>
            <h3>Overdue</h3>
            <ul>
              {data.overdue.map((l) => (
                <li key={l._id}>
                  {l.item?.title} — due {l.dueDate && new Date(l.dueDate).toLocaleDateString()}
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="muted">No overdue loans right now.</p>
        )}
      </div>

      {!rep.completedLoans && !data.lending.itemsLentOverTime?.length ? (
        <EmptyState
          title="Charts will appear after activity"
          description="Complete a borrow or lend cycle to populate analytics."
          actionLabel="Discover items"
          actionTo="/items"
        />
      ) : null}
    </section>
  );
}

function StatCard({ label, value }) {
  return (
    <div className="panel stat-card">
      <span className="muted">{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function ChartCard({ title, data, xKey }) {
  if (!data?.length) {
    return (
      <div className="panel chart-card">
        <h2>{title}</h2>
        <p className="muted chart-empty">No data yet — complete a few loans to see trends.</p>
      </div>
    );
  }
  return (
    <div className="panel chart-card">
      <h2>{title}</h2>
      <ResponsiveContainer width="100%" height={260}>
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID} />
          <XAxis dataKey={xKey} tick={{ fill: CHART_TICK, fontSize: 12 }} />
          <YAxis allowDecimals={false} tick={{ fill: CHART_TICK, fontSize: 12 }} />
          <Tooltip />
          <Bar dataKey="count" fill={CHART_ULTRA} radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}