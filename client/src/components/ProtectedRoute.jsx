import { Navigate, useLocation } from 'react-router-dom';
import { Loader } from './ui';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ children, roles }) {
  const { isAuthenticated, loading, role } = useAuth();
  const location = useLocation();

  if (loading) return <div className="grid min-h-[60vh] place-items-center"><Loader label="Checking your session…" /></div>;
  if (!isAuthenticated) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  if (roles && !roles.includes(role)) {
    const fallback = role === 'rider' ? '/rider' : role === 'admin' || role === 'staff' ? '/admin' : '/';
    return <Navigate to={fallback} replace />;
  }
  return children;
}
