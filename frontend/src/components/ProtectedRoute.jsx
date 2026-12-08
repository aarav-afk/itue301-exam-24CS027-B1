import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function ProtectedRoute({ roles }) {
  const { token, role } = useAuth();
  if (!token) return <Navigate to="/" replace />;
  if (roles && !roles.includes(role)) {
    return <Navigate to={role === 'agent' ? '/agent' : role === 'customer' ? '/book' : '/'} replace />;
  }
  return <Outlet />;
}
