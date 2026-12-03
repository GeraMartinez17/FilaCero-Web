import { LogOut, Menu, X } from "lucide-react";
import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { parseApiError } from "../../api/client";
import { useAuth } from "../../features/auth/use-auth";
import { Sidebar } from "./Sidebar";

const roleLabels = {
  admin: "Administrador",
  employee: "Empleado",
  client: "Cliente",
};

export function AppLayout() {
  const { user, signOut } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const navigate = useNavigate();

  if (!user || user.role === "client") return null;

  const logout = async () => {
    setSigningOut(true);
    try {
      await signOut();
      navigate("/login", { replace: true });
    } catch (error) {
      navigate("/login", {
        replace: true,
        state: {
          logoutWarning: `Se cerró la sesión local, pero no se pudo confirmar el cierre en el servidor: ${parseApiError(error).message}`,
        },
      });
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <div className="app-shell">
      {menuOpen && (
        <button
          className="mobile-backdrop"
          aria-label="Cerrar menú"
          onClick={() => setMenuOpen(false)}
        />
      )}
      <aside className={`sidebar-wrap ${menuOpen ? "sidebar-open" : ""}`}>
        <div className="sidebar-mobile-head">
          <NavLink to="/queue" className="brand-mark">
            <span className="brand-icon">F</span> FilaCero
          </NavLink>
          <button
            className="icon-button"
            onClick={() => setMenuOpen(false)}
            aria-label="Cerrar menú"
          >
            <X size={20} />
          </button>
        </div>
        <Sidebar role={user.role} onNavigate={() => setMenuOpen(false)} />
      </aside>

      <div className="main-column">
        <header className="topbar">
          <button
            className="icon-button mobile-menu-button"
            onClick={() => setMenuOpen(true)}
            aria-label="Abrir menú"
          >
            <Menu size={21} />
          </button>
          <div className="topbar-spacer" />
          <div className="user-summary">
            <div className="avatar">{user.name.trim().charAt(0).toUpperCase()}</div>
            <div className="user-summary-copy">
              <span className="user-name">{user.name}</span>
              <span className="user-role">{roleLabels[user.role]}</span>
            </div>
          </div>
          <button
            className="button-quiet"
            onClick={() => void logout()}
            disabled={signingOut}
          >
            <LogOut size={17} />
            <span className="logout-label">
              {signingOut ? "Cerrando…" : "Cerrar sesión"}
            </span>
          </button>
        </header>
        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
