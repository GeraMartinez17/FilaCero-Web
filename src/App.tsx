import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { LoaderCircle } from "lucide-react";
import { lazy, Suspense, useState } from "react";
import {
  BrowserRouter,
  Navigate,
  Outlet,
  Route,
  Routes,
} from "react-router-dom";
import { AppLayout } from "./components/layout/AppLayout";
import { AuthProvider } from "./features/auth/auth-provider";
import type { WebRole } from "./features/auth/auth-context";
import { useAuth } from "./features/auth/use-auth";

const LoginPage = lazy(async () => {
  const module = await import("./features/auth/pages/LoginPage");
  return { default: module.LoginPage };
});
const RegisterPage = lazy(async () => {
  const module = await import("./features/auth/pages/RegisterPage");
  return { default: module.RegisterPage };
});
const ProfilePage = lazy(async () => {
  const module = await import("./features/profile/ProfilePage");
  return { default: module.ProfilePage };
});
const EmployeesPage = lazy(async () => {
  const module = await import("./features/employees/EmployeesPage");
  return { default: module.EmployeesPage };
});
const EstablishmentsPage = lazy(async () => {
  const module = await import("./features/establishments/EstablishmentsPage");
  return { default: module.EstablishmentsPage };
});
const EstablishmentDetailPage = lazy(async () => {
  const module = await import("./features/establishments/EstablishmentDetailPage");
  return { default: module.EstablishmentDetailPage };
});
const QueuePage = lazy(async () => {
  const module = await import("./features/queue/QueuePage");
  return { default: module.QueuePage };
});
const HistoryPage = lazy(async () => {
  const module = await import("./features/history/HistoryPage");
  return { default: module.HistoryPage };
});

const DashboardPage = lazy(async () => {
  const module = await import("./features/dashboard/DashboardPage");
  return { default: module.DashboardPage };
});

function SessionLoading() {
  return (
    <main className="loading-screen" aria-live="polite">
      <div className="loading-brand"><span className="brand-icon">F</span> FilaCero</div>
      <LoaderCircle className="animate-spin text-blue-600" size={28} />
      <p>Comprobando tu sesión…</p>
    </main>
  );
}

function SessionError({ message }: { message: string }) {
  return (
    <main className="loading-screen">
      <div className="alert-error max-w-md text-center" role="alert">
        {message}
      </div>
      <button className="button-primary" onClick={() => window.location.reload()}>
        Reintentar
      </button>
    </main>
  );
}

function RequireRole({ roles }: { roles?: WebRole[] }) {
  const { user, loading } = useAuth();
  if (loading) return <SessionLoading />;
  if (!user || user.role === "client") return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/queue" replace />;
  return <Outlet />;
}

function AppRoutes() {
  const { loading, error } = useAuth();
  if (error) return <SessionError message={error} />;
  if (loading) return <SessionLoading />;

  return (
    <Suspense fallback={<SessionLoading />}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route element={<RequireRole />}>
          <Route element={<AppLayout />}>
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route element={<RequireRole roles={["admin"]} />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/establishments" element={<EstablishmentsPage />} />
              <Route path="/establishments/:id" element={<EstablishmentDetailPage />} />
              <Route path="/employees" element={<EmployeesPage />} />
            </Route>
            <Route path="/queue" element={<QueuePage />} />
            <Route path="/live" element={<Navigate to="/queue" replace />} />
            <Route path="/history" element={<HistoryPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="*" element={<Navigate to="/queue" replace />} />
          </Route>
        </Route>
      </Routes>
    </Suspense>
  );
}

export default function App() {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}
