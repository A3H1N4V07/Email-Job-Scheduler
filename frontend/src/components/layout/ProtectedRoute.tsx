import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Spinner } from '../ui/Spinner';

//shows spinner while checking session
export function ProtectedRoute() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center text-muted">
        <Spinner size={24} />
      </div>
    );
  }

  return user ? <Outlet /> : <Navigate to="/login" replace />;
}
