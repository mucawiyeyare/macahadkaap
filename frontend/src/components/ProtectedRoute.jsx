import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { LoadingSpinner } from './UI';
import { hasFinanceAccess } from '../utils/access';

export default function ProtectedRoute({ children, roles, finance }) {
  const { user, loading } = useAuth();
  const { pathname } = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <LoadingSpinner label="Verifying session..." />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.role === 'super_admin' && !['/institutes', '/profile'].includes(pathname)) {
    return <Navigate to="/institutes" replace />;
  }

  if ((roles && !roles.includes(user.role)) || (finance && !hasFinanceAccess(user))) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}
