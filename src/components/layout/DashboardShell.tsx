import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Briefcase,
  ClipboardCheck,
  ClipboardList,
  Compass,
  Factory,
  KeyRound,
  LogOut,
  Paintbrush,
  ReceiptIndianRupee,
  ShieldCheck,
  Truck,
  Users,
  Wallet,
} from 'lucide-react';
import { dashboardPathForUser, useAuth } from '../../context/AuthContext';
import { NotificationBell } from '../ui/NotificationBell';
import { cn } from '../../lib/format';
import type { Role, SubRole } from '../../types/domain';

interface NavItem {
  label: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
  allowedSubRoles?: SubRole[];
}

const ROLE_NAVS: Record<Role, NavItem[]> = {
  CUSTOMER: [
    { label: 'Fleet Overview', to: '/dashboard/customer', icon: Compass },
    { label: 'Chassis Marketplace', to: '/chassis', icon: Truck },
    { label: '3D Livery Studio', to: '/3d-studio', icon: Paintbrush },
    { label: 'Budget Planner', to: '/budget-planner', icon: Wallet },
    { label: 'Compare Quotes', to: '/compare', icon: ClipboardList },
    { label: 'Workshops', to: '/manufacturers', icon: Factory },
  ],
  MANUFACTURER: [
    { label: 'Workshop Overview', to: '/dashboard/manufacturer', icon: Factory },
    {
      label: 'Owner Operations',
      to: '/dashboard/manufacturer/owner',
      icon: KeyRound,
      allowedSubRoles: ['OWNER'],
    },
    {
      label: 'Project Manager',
      to: '/dashboard/manufacturer/project-manager',
      icon: Briefcase,
      allowedSubRoles: ['OWNER', 'PROJECT_MANAGER'],
    },
    {
      label: 'Supervisor Floor',
      to: '/dashboard/manufacturer/supervisor',
      icon: ClipboardCheck,
      allowedSubRoles: ['OWNER', 'PROJECT_MANAGER', 'SUPERVISOR'],
    },
    {
      label: 'Accountant & GST',
      to: '/dashboard/manufacturer/accountant',
      icon: ReceiptIndianRupee,
      allowedSubRoles: ['OWNER', 'ACCOUNTANT'],
    },
    {
      label: '3D Paint Bay',
      to: '/3d-studio',
      icon: Paintbrush,
      allowedSubRoles: ['OWNER', 'PROJECT_MANAGER', 'SUPERVISOR'],
    },
  ],
  ADMIN: [
    { label: 'Control Plane', to: '/dashboard/admin', icon: ShieldCheck },
    { label: 'Workshop KYC', to: '/manufacturers', icon: Users },
    { label: 'Public Home', to: '/', icon: Compass },
  ],
};

export function DashboardShell({
  breadcrumb,
  action,
  children,
}: {
  breadcrumb: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { user, logout, demoLogin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  if (!user) return null;

  const navItems = (ROLE_NAVS[user.role] || ROLE_NAVS.CUSTOMER).filter(
    (item) => !item.allowedSubRoles || item.allowedSubRoles.includes(user.subRole)
  );

  const handleSwitchDemo = async (roleOrSubRole: string) => {
    const logged = await demoLogin(roleOrSubRole);
    navigate(dashboardPathForUser(logged));
  };

  const handleSignOut = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex bg-[#F5F7FA]">
      {/* Fixed 256px Deep Chassis Navy Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col bg-[#142B45] text-slate-200 border-r border-white/10">
        <div className="h-16 px-6 flex items-center border-b border-white/10">
          <Link to="/" className="font-display text-lg font-bold tracking-tight text-white">
            CHASSISCRAFT
          </Link>
        </div>

        <div className="px-6 py-5 border-b border-white/10 space-y-1">
          <p className="text-xs text-slate-300">
            {user.role} · {user.subRole} · {user.district}
          </p>
          <p className="text-sm font-semibold text-white truncate">{user.fullName}</p>
          <p className="text-xs text-slate-400 truncate">{user.email}</p>
          {user.isDemo && (
            <p className="text-[11px] font-mono text-[#F28C28] pt-1">Demo session</p>
          )}
        </div>

        <nav className="flex-1 p-4 space-y-1" aria-label="Portal navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
                  active
                    ? 'bg-[#F28C28] text-[#142B45] font-semibold'
                    : 'text-slate-200 hover:bg-white/10 hover:text-white'
                )}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Quick Role & Sub-Role Switcher */}
        <div className="p-4 border-t border-white/10 space-y-2.5">
          <p className="text-xs font-medium text-slate-400">Switch Role Workspace</p>
          <div className="grid grid-cols-3 gap-1.5">
            {[
              { key: 'OWNER', label: 'Owner' },
              { key: 'PROJECT_MANAGER', label: 'PM' },
              { key: 'SUPERVISOR', label: 'Sup' },
              { key: 'ACCOUNTANT', label: 'Accts' },
              { key: 'FLEET_OPERATOR', label: 'Cust' },
              { key: 'SUPER_ADMIN', label: 'Admin' },
            ].map((r) => (
              <button
                key={r.key}
                type="button"
                onClick={() => handleSwitchDemo(r.key)}
                className={cn(
                  'px-2 py-1.5 text-[11px] font-semibold rounded border transition-colors cursor-pointer whitespace-nowrap',
                  user.subRole === r.key
                    ? 'bg-[#F28C28] text-[#142B45] border-[#F28C28]'
                    : 'border-white/20 text-slate-200 hover:border-[#F28C28] hover:text-white'
                )}
              >
                {r.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 mt-2 text-xs font-medium text-slate-200 border border-white/20 rounded-lg hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link to="/" className="lg:hidden font-display font-bold text-[#142B45]">
              CHASSISCRAFT
            </Link>
            <span className="text-sm text-slate-600 truncate">{breadcrumb}</span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {action}
            <NotificationBell />
            <button
              type="button"
              onClick={handleSignOut}
              className="lg:hidden px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg text-[#142B45]"
            >
              Sign Out
            </button>
          </div>
        </header>

        {/* Mobile Workshop Navigation Bar */}
        {navItems.length > 1 && (
          <nav className="lg:hidden bg-white border-b border-slate-200 px-4 py-2 flex items-center gap-2 overflow-x-auto">
            {navItems.map((item) => {
              const active = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={cn(
                    'px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors',
                    active ? 'bg-[#142B45] text-white' : 'text-slate-600 hover:bg-slate-100'
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        )}

        <main className="flex-1 p-6 lg:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
