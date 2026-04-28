import React from 'react';
import { NavLink } from 'react-router-dom';
import { LayoutDashboard, ClipboardList, Package, Wallet, Settings, Briefcase } from 'lucide-react';
import clsx from 'clsx';
import { useAuth } from '../../contexts/AuthContext';

// Mobile nav with role-based filtering
const mobileLinks = [
  { path: '/', label: 'الرئيسية', icon: LayoutDashboard, roles: ['admin', 'sales', 'technician'] },
  { path: '/orders', label: 'الطلبات', icon: ClipboardList, roles: ['admin', 'sales', 'technician'] },
  { path: '/inventory', label: 'المخزون', icon: Package, roles: ['admin', 'sales', 'technician'] },
  { path: '/finance', label: 'المالية', icon: Wallet, roles: ['admin'] },
  { path: '/partners', label: 'الشركاء', icon: Briefcase, roles: ['admin'] },
  { path: '/settings', label: 'الإعدادات', icon: Settings, roles: ['admin'] },
];

export const BottomNav = () => {
  const { user } = useAuth();
  const userRole = user?.role || 'technician';

  const filteredLinks = mobileLinks.filter(link => link.roles.includes(userRole));

  return (
    <nav className="bottom-nav">
      {filteredLinks.map((link) => {
        const Icon = link.icon;
        return (
          <NavLink
            key={link.path}
            to={link.path}
            className={({ isActive }) => clsx('bottom-nav-item', isActive && 'active')}
          >
            <Icon size={22} />
            <span>{link.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );
};
