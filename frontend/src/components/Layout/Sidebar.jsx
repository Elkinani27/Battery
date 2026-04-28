import React from 'react';
import { NavLink } from 'react-router-dom';
import { LayoutDashboard, ClipboardList, Package, Users, Wallet, Settings, CheckSquare, Briefcase, Calculator, BookOpen, Truck, Wrench, FileText, ShieldCheck, Cog, FlaskConical, Layout } from 'lucide-react';
import clsx from 'clsx';
import { useAuth } from '../../contexts/AuthContext';

const allNavLinks = [
  { path: '/', label: 'الرئيسية', icon: LayoutDashboard, roles: ['admin', 'sales', 'technician'], exact: true },
  { path: '/orders', label: 'الطلبات', icon: ClipboardList, roles: ['admin', 'sales', 'technician'] },
  { path: '/tasks', label: 'المهام', icon: CheckSquare, roles: ['admin', 'sales', 'technician'] },
  { path: '/inventory', label: 'المخزون', icon: Package, roles: ['admin', 'sales', 'technician'] },
  { path: '/calculator', label: 'الحاسبة', icon: Calculator, roles: ['admin', 'sales', 'technician'] },
  { path: '/finance', label: 'المالية', icon: Wallet, roles: ['admin'] },
  { path: '/accounting', label: 'الحسابات والتصفية', icon: BookOpen, roles: ['admin'] },
  { path: '/staff', label: 'طاقم العمل والشركاء', icon: Users, roles: ['admin'] },
  { path: '/suppliers', label: 'الموردين', icon: Truck, roles: ['admin'] },
  { path: '/fixed-assets', label: 'الأصول الثابتة', icon: Wrench, roles: ['admin'] },

  { path: '/warranty', label: 'الضمان', icon: ShieldCheck, roles: ['admin', 'sales', 'technician'] },
  { path: '/equipment', label: 'صيانة المعدات', icon: Cog, roles: ['admin'] },
  { path: '/qa', label: 'مراقبة الجودة', icon: FlaskConical, roles: ['admin', 'technician'] },
  { path: '/templates', label: 'قوالب التصميم', icon: Layout, roles: ['admin'] },
  { path: '/customers', label: 'العملاء', icon: Users, roles: ['admin', 'sales'] },
  { path: '/settings/activity', label: 'سجل النشاط', icon: ClipboardList, roles: ['admin'] },
  { path: '/settings', label: 'الإعدادات', icon: Settings, roles: ['admin'], exact: true },
];

export const Sidebar = () => {
  const { user } = useAuth();
  const userRole = user?.role || 'technician';

  const navLinks = allNavLinks.filter(link => link.roles.includes(userRole));

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        Odra
      </div>
      <nav className="sidebar-nav">
        {navLinks.map((link) => {
          const Icon = link.icon;
          return (
            <NavLink
              key={link.path}
              to={link.path}
              end={link.exact}
              className={({ isActive }) => clsx('nav-item', isActive && 'active')}
            >
              <Icon size={20} />
              <span>{link.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </aside>
  );
};
