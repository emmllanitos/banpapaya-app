import { lazy, Suspense } from "react";
import { Route, Routes, Navigate } from "react-router";
import { AuthProvider } from "./context/authContext";
import { Layout } from "./components/Layout";
import { ProtectedRoute, PublicRoute } from "./components/RouteGuards";
import { Loading } from "./components/ui";
import { Home } from "./routes/Home";
import { Login } from "./routes/Login";
import { Register } from "./routes/Register";
import "./index.css";

// La cuenta se descarga después de entrar: así el inicio abre más rápido
const Account = lazy(() =>
  import("./routes/Account").then((module) => ({ default: module.Account }))
);

function App() {
  return (
    <AuthProvider>
      <Suspense fallback={<Loading />}>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route
              path="login"
              element={
                <PublicRoute>
                  <Login />
                </PublicRoute>
              }
            />
            <Route
              path="register"
              element={
                <PublicRoute>
                  <Register />
                </PublicRoute>
              }
            />
            <Route
              path="cuenta"
              element={
                <ProtectedRoute>
                  <Account />
                </ProtectedRoute>
              }
            />
            {/* Ruta anterior del perfil */}
            <Route path="profile" element={<Navigate replace to="/cuenta" />} />
            <Route path="*" element={<Navigate replace to="/" />} />
          </Route>
        </Routes>
      </Suspense>
    </AuthProvider>
  );
}

export default App;
