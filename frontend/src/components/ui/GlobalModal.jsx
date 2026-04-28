import React from 'react';
import { useModalStore } from '../../store/modalStore';
import { Button } from './Button';
import { AlertTriangle, Info } from 'lucide-react';

export const GlobalModal = () => {
  const { isOpen, type, message, onConfirm, close } = useModalStore();

  if (!isOpen) return null;

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 9999,
      backgroundColor: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(4px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center'
    }}>
      <div style={{
        backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-lg)',
        padding: '1.5rem', width: '100%', maxWidth: '400px',
        border: '1px solid var(--border)', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.5)',
        display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center',
        gap: '1rem'
      }}>
        {type === 'confirm' ? (
          <AlertTriangle size={48} color="var(--accent-orange)" />
        ) : (
          <Info size={48} color="var(--accent-blue)" />
        )}
        
        <p style={{ margin: '0.5rem 0 1.5rem 0', fontSize: '1.1rem', color: 'var(--text-primary)', lineHeight: '1.5' }}>
          {message}
        </p>

        <div style={{ display: 'flex', gap: '0.75rem', width: '100%', justifyContent: 'center' }}>
          {type === 'confirm' ? (
            <>
              <Button variant="outline" style={{ flex: 1 }} onClick={close}>إلغاء</Button>
              <Button variant="primary" style={{ flex: 1, backgroundColor: 'var(--accent-red)' }} onClick={() => {
                if (onConfirm) onConfirm();
                close();
              }}>تأكيد</Button>
            </>
          ) : (
            <Button variant="primary" style={{ minWidth: '120px' }} onClick={close}>حسناً</Button>
          )}
        </div>
      </div>
    </div>
  );
};
