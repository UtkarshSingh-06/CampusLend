import { useEffect, useState } from 'react';
import api, { getErrorMessage } from '../api/client.js';
import ItemCard from '../components/ItemCard.jsx';
import PageHeader from '../components/PageHeader.jsx';
import ErrorBanner from '../components/ErrorBanner.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { ItemGridSkeleton } from '../components/Skeleton.jsx';

const CATEGORIES = ['', 'textbook', 'electronics', 'tools', 'lab', 'camera', 'other'];
const CONDITIONS = ['', 'new', 'good', 'fair', 'worn'];

export default function ItemsPage() {
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState({ page: 1, pages: 1 });
  const [filters, setFilters] = useState({
    q: '',
    category: '',
    condition: '',
    sort: 'newest',
    availableOnly: false,
    page: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const params = { page: filters.page, limit: 12 };
        if (filters.q) params.q = filters.q;
        if (filters.category) params.category = filters.category;
        if (filters.condition) params.condition = filters.condition;
        if (filters.sort) params.sort = filters.sort;
        if (filters.availableOnly) params.availableOnly = 'true';
        const { data } = await api.get('/items', { params });
        if (!cancelled) {
          setItems(data.data);
          setMeta(data.meta || { page: 1, pages: 1 });
        }
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [filters]);

  return (
    <section>
      <PageHeader
        title="Discover"
        subtitle="Search listings shared by students and neighbours near campus."
      />
      <div className="filters">
        <FormLabel label="Search" htmlFor="search">
          <input
            id="search"
            type="text"
            placeholder="Title or keywords"
            value={filters.q}
            onChange={(e) => setFilters({ ...filters, q: e.target.value, page: 1 })}
          />
        </FormLabel>
        <FormLabel label="Category" htmlFor="category">
          <select
            id="category"
            value={filters.category}
            onChange={(e) => setFilters({ ...filters, category: e.target.value, page: 1 })}
          >
            <option value="">All categories</option>
            {CATEGORIES.filter(Boolean).map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </FormLabel>
        <FormLabel label="Condition" htmlFor="condition">
          <select
            id="condition"
            value={filters.condition}
            onChange={(e) => setFilters({ ...filters, condition: e.target.value, page: 1 })}
          >
            <option value="">Any condition</option>
            {CONDITIONS.filter(Boolean).map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </FormLabel>
        <FormLabel label="Sort" htmlFor="sort">
          <select
            id="sort"
            value={filters.sort}
            onChange={(e) => setFilters({ ...filters, sort: e.target.value, page: 1 })}
          >
            <option value="newest">Newest</option>
            <option value="oldest">Oldest</option>
          </select>
        </FormLabel>
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={filters.availableOnly}
            onChange={(e) => setFilters({ ...filters, availableOnly: e.target.checked, page: 1 })}
          />
          Available only
        </label>
      </div>

      <ErrorBanner
        message={error}
        hint={error ? 'Check your connection and reload the page.' : null}
      />
      {loading ? (
        <ItemGridSkeleton />
      ) : items.length === 0 ? (
        <EmptyState
          title="No items match"
          description="Try clearing filters or list something your neighbours could borrow."
          actionLabel="List an item"
          actionTo="/items/new"
        />
      ) : (
        <div className="grid-discover">
          {items.map((item) => (
            <ItemCard key={item._id} item={item} />
          ))}
        </div>
      )}

      {meta.pages > 1 && !loading ? (
        <nav className="pagination" aria-label="Pagination">
          <span>
            Page {meta.page} of {meta.pages}
          </span>
          {meta.page > 1 ? (
            <button
              type="button"
              className="btn alt small"
              onClick={() => setFilters({ ...filters, page: filters.page - 1 })}
            >
              Previous
            </button>
          ) : null}
          {meta.page < meta.pages ? (
            <button
              type="button"
              className="btn alt small"
              onClick={() => setFilters({ ...filters, page: filters.page + 1 })}
            >
              Next
            </button>
          ) : null}
        </nav>
      ) : null}
    </section>
  );
}

function FormLabel({ label, htmlFor, children }) {
  return (
    <div className="form-field" style={{ marginBottom: 0 }}>
      <label htmlFor={htmlFor}>{label}</label>
      {children}
    </div>
  );
}