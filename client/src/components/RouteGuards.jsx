import { Navigate } from "react-router";
import { useAuth } from "../context/useAuth";
import { Loading } from "./ui";

// La cuenta solo se abre con sesión iniciada y rostro verificado
export function ProtectedRoute({ children }) {
  const { user, faceVerified, loading } = useAuth();

  if (loading) return <Loading />;

  // replace: la redirección no queda en el historial, así "atrás" no rebota
  if (!user || !faceVerified) return <Navigate to="/login" replace />;

  return children;
}

// Login y registro: si ya entró del todo, lo lleva a su cuenta
export function PublicRoute({ children }) {
  const { user, faceVerified, loading } = useAuth();

  if (loading) return <Loading />;

  if (user && faceVerified) return <Navigate to="/cuenta" replace />;

  return children;
}
