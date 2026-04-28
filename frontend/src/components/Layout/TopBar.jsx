import React from 'react';
import { useNavigate } from 'react-router-dom';
import { User, LogOut } from 'lucide-react';
import { Button } from '../ui/Button';
import { useAuth } from '../../contexts/AuthContext';

export const TopBar = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const roleMap = { admin: 'مدير', technician: 'فني', sales: 'مبيعات' };

  return (
    <header className="topbar">
      {/* يظهر فقط على الموبايل */}
      <div className="mobile-title" style={{ fontSize: '1.25rem', fontWeight: 'bold', color: 'var(--accent-blue)' }}>
        Odra
      </div>
      
      <div className="topbar-right" style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginRight: 'auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <div style={{ backgroundColor: 'rgba(59, 130, 246, 0.2)', color: 'var(--accent-blue)', padding: '0.5rem', borderRadius: '50%', display: 'flex' }}>
            <User size={18} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', lineHeight: '1.2' }}>
            <span style={{ fontSize: '0.875rem', fontWeight: '600', color: 'white' }}>{user?.name || 'مستخدم'}</span>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{roleMap[user?.role] || user?.role || ''}</span>
          </div>
        </div>
        
        <Button variant="outline" icon={<LogOut size={16} />} aria-label="تسجيل الخروج" onClick={handleLogout} />
      </div>
    </header>
  );
};
