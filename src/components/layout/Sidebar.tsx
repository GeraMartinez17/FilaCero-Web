import {
  Activity,
  BarChart3,
  BriefcaseBusiness,
  ClipboardList,
  LayoutDashboard,
  Users,
  UserRound,
} from "lucide-react";
import { NavLink } from "react-router-dom";
import type { WebRole } from "../../features/auth/auth-context";

type SidebarProps = {
  role: WebRole;
  onNavigate?: () => void;
};

const adminLinks = [
  { to: "/dashboard", label: "Panel y estadísticas", icon: LayoutDashboard },
  { to: "/queue", label: "Fila en vivo", icon: Activity },
  { to: "/establishments", label: "Establecimientos", icon: BriefcaseBusiness },
  { to: "/employees", label: "Empleados", icon: Users },
  { to: "/history", label: "Historial", icon: ClipboardList },
  { to: "/profile", label: "Perfil", icon: UserRound },
];

const employeeLinks = [
  { to: "/queue", label: "Fila en vivo", icon: Activity },
  { to: "/history", label: "Historial", icon: ClipboardList },
  { to: "/profile", label: "Perfil", icon: UserRound },
];

export function Sidebar({ role, onNavigate }: SidebarProps) {
  const links = role === "admin" ? adminLinks : employeeLinks;

  return (
    <div className="sidebar">
      <NavLink to="/queue" className="brand-mark sidebar-brand">
        <span className="brand-icon">F</span>
        <span>FilaCero</span>
      </NavLink>
      <div className="sidebar-section-label">MENÚ PRINCIPAL</div>
      <nav className="nav-list" aria-label="Navegación principal">
        {links.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end
            onClick={onNavigate}
            className={({ isActive }) =>
              `nav-link ${isActive ? "nav-link-active" : ""}`
            }
          >
            <Icon size={19} strokeWidth={1.8} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
      <div className="sidebar-footer">
        <BarChart3 size={17} />
        <span>FilaCero · Gestión de turnos</span>
      </div>
    </div>
  );
}
