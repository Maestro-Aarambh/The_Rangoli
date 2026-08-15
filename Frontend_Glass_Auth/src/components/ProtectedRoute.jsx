import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";

export default function ProtectedRoute({ children, excludeAdmin = false }) {
  const { isAuthenticated, isAdmin, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-canvas pt-[4.5rem] px-4 py-10 animate-pulse">
        <div className="max-w-2xl mx-auto h-8 bg-surface border border-line w-48 mb-4" />
        <div className="max-w-2xl mx-auto h-24 bg-surface border border-line" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (excludeAdmin && isAdmin) {
    return <Navigate to="/admin" replace />;
  }

  return children;
}
