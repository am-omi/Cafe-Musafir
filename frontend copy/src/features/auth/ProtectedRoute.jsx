import { Navigate } from 'react-router-dom';
import { getHomePath } from '../../constants/roles';
import { getSession } from '../../utils/session';

export default function ProtectedRoute({ role, children }) {
  const session = getSession();
  if (!session.token) return <Navigate to="/admin/login" replace />;
  if (session.role !== role) return <Navigate to={getHomePath(session.role)} replace />;
  return children;
}
