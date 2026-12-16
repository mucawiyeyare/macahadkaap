import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { LoadingSpinner } from './UI';
import { hasFinanceAccess } from '../utils/access';

export default function ProtectedRoute({ children, roles, finance }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <LoadingSpinner label="Verifying MachadKaab session..." />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if ((roles && !roles.includes(user.role)) || (finance && !hasFinanceAccess(user))) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}
