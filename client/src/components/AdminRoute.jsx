import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { ItemGridSkeleton } from './Skeleton.jsx';

const ADMIN_ROLES = ['moderator', 'institution_admin', 'platform_admin'];

export default function AdminRoute({ children }) {
  const { user, loading, isAuthenticated } = useAuth();

  if (loading) {
    return (
      <div role="status" aria-live="polite">
        <ItemGridSkeleton count={2} />
      </div>
    );
  }
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (!ADMIN_ROLES.includes(user?.role)) return <Navigate to="/dashboard" replace />;
  return children;
}
