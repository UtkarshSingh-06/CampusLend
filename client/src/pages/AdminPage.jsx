import { useEffect, useState } from 'react';
import api, { getErrorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import PageHeader from '../components/PageHeader.jsx';
import ErrorBanner from '../components/ErrorBanner.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { ItemGridSkeleton } from '../components/Skeleton.jsx';

function idOf(value) {
  if (!value) return '';
  return String(value._id || value);
}

export default function AdminPage() {
  const { user } = useAuth();
  const [analytics, setAnalytics] = useState(null);
  const [users, setUsers] = useState([]);
  const [reports, setReports] = useState([]);
  const [disputes, setDisputes] = useState([]);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');

  const load = async () => {
    try {
      const [a, u, r, d] = await Promise.all([
        api.get('/admin/analytics'),
        api.get('/admin/users'),
        api.get('/admin/reports'),
        api.get('/admin/disputes'),
      ]);
      setAnalytics(a.data.data);
      setUsers(u.data.data);
      setReports(r.data.data);
      setDisputes(d.data.data);
      setError('');
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  useEffect(() => {
    load();
  }, []);

  const setStatus = async (id, accountStatus) => {
    setBusyId(id);
    setError('');
    try {
      await api.patch(`/admin/users/${id}/status`, { accountStatus });
      await load();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyId('');
    }
  };

  if (!analytics && !error) return <ItemGridSkeleton count={2} />;

  const stats = analytics
    ? [
        ['Members', analytics.users],
        ['Items', analytics.items],
        ['Loans', analytics.loans],
        ['Open reports', analytics.openReports],
        ['Open disputes', analytics.openDisputes],
      ]
    : [];

  return (
    <section className="admin-page">
      <PageHeader title="Administration" subtitle="Moderation, accounts, and campus operations." />
      <ErrorBanner message={error} />
      {stats.length ? (
        <div className="stats-row">
          {stats.map(([label, value]) => (
            <div className="panel stat-card" key={label}>
              <span className="muted">{label}</span>
              <strong>{value}</strong>
            </div>
          ))}
        </div>
      ) : null}

      <section className="admin-section">
        <h2>Users</h2>
        {users.length === 0 ? (
          <EmptyState title="No members" description="Campus accounts will appear here." />
        ) : (
          <ul className="panel admin-list admin-list--users">
            {users.map((entry) => {
              const self = idOf(entry) === idOf(user);
              return (
                <li key={entry._id} className="admin-user">
                  <strong>{entry.name}</strong>
                  <span className="admin-user__email">{entry.email}</span>
                  <span className="badge">{entry.role?.replaceAll('_', ' ')}</span>
                  <span className="badge">{entry.accountStatus}</span>
                  {self ? (
                    <span className="muted admin-user__action">You</span>
                  ) : entry.accountStatus === 'active' ? (
                    <button
                      type="button"
                      className="btn danger small admin-user__action"
                      disabled={busyId === entry._id}
                      onClick={() => setStatus(entry._id, 'suspended')}
                    >
                      {busyId === entry._id ? 'Saving…' : 'Suspend'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn alt small admin-user__action"
                      disabled={busyId === entry._id}
                      onClick={() => setStatus(entry._id, 'active')}
                    >
                      {busyId === entry._id ? 'Saving…' : 'Restore'}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <div className="admin-split">
        <section className="admin-section">
          <h2>Reports</h2>
          {reports.length === 0 ? (
            <EmptyState title="No reports" description="Listing and account reports will appear here." />
          ) : (
            <ul className="admin-list">
              {reports.map((report) => (
                <li key={report._id} className="panel admin-record">
                  <div>
                    <strong>{report.targetType}</strong>
                    <p>{report.reason}</p>
                  </div>
                  <span className="badge">{report.status}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="admin-section">
          <h2>Disputes</h2>
          {disputes.length === 0 ? (
            <EmptyState title="No disputes" description="Loan disputes will appear here." />
          ) : (
            <ul className="admin-list">
              {disputes.map((dispute) => (
                <li key={dispute._id} className="panel admin-record">
                  <div>
                    <strong>Loan dispute</strong>
                    <p>{dispute.reason}</p>
                  </div>
                  <span className="badge">{dispute.status}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </section>
  );
}
