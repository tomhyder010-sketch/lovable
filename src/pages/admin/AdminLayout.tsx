import { Link, Outlet, useLocation } from "react-router-dom";
import {
  Building2,
  ClipboardList,
  HandCoins,
  PhoneOutgoing,
} from "lucide-react";
import { CLIENT_FORM_PATH, CLOSER_FORM_PATH, DASHBOARD_PATH } from "../../lib/paths";

const NAV = [
  { to: DASHBOARD_PATH, label: "Setter Analytics", icon: PhoneOutgoing },
  { to: `${DASHBOARD_PATH}/closers`, label: "Closer Analytics", icon: HandCoins },
  { to: `${DASHBOARD_PATH}/clients`, label: "Clients", icon: Building2 },
];

const FORM_LINKS = [
  { to: "/", label: "Setter EOD form" },
  { to: CLOSER_FORM_PATH, label: "Closer EOD form" },
  { to: CLIENT_FORM_PATH, label: "Client EOD form" },
];

export default function AdminLayout() {
  const location = useLocation();

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <aside className="flex w-60 shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground">
        <div className="px-5 py-5">
          <div className="text-xs uppercase tracking-widest text-primary">
            Systemised Scaling
          </div>
          <div className="text-lg font-semibold">Analytics</div>
        </div>
        <nav className="flex-1 space-y-1 px-2">
          {NAV.map((item) => {
            const active = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm transition ${
                  active
                    ? "bg-sidebar-accent text-sidebar-accent-foreground"
                    : "hover:bg-sidebar-accent/60"
                }`}
              >
                <item.icon className="h-4 w-4" /> {item.label}
              </Link>
            );
          })}
          <div className="my-2 border-t border-sidebar-border" />
          {FORM_LINKS.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="flex items-center gap-3 rounded-md px-3 py-2 text-sm transition hover:bg-sidebar-accent/60"
            >
              <ClipboardList className="h-4 w-4" /> {item.label}
            </Link>
          ))}
        </nav>
      </aside>
      <main className="min-w-0 flex-1">
        <Outlet />
      </main>
    </div>
  );
}
