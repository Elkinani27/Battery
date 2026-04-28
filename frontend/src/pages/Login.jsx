import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { useAuth } from '../contexts/AuthContext';

export const Login = () => {
  const navigate = useNavigate();
  const { login, user, loading: authLoading } = useAuth();
  const [username, setUsername] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // If already logged in, redirect
  React.useEffect(() => {
    if (user) {
      navigate('/', { replace: true });
    }
  }, [user, navigate]);

  if (user) return null;

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!username.trim()) {
      setError('الرجاء إدخال اسم المستخدم');
      return;
    }
    if (!pin) {
      setError('الرجاء إدخال كلمة المرور');
      return;
    }
    
    setIsSubmitting(true);
    setError('');
    try {
      await login(username.trim(), pin);
      navigate('/');
    } catch (err) {
      setError(err.message || 'اسم المستخدم أو كلمة المرور غير صحيحة');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'center', 
      minHeight: '100vh', backgroundColor: 'var(--bg-primary)', padding: '1rem'
    }}>
      <Card style={{ width: '100%', maxWidth: '400px', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        <div style={{ textAlign: 'center' }}>
          <h2 style={{ color: 'var(--accent-blue)', marginBottom: '0.5rem', fontFamily: "'Inter', sans-serif", letterSpacing: '1px' }}>Odra</h2>
          <p style={{ color: 'var(--text-secondary)' }}>تسجيل الدخول</p>
        </div>

        <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          
          <div className="input-group">
            <label className="input-label">اسم المستخدم</label>
            <input 
              type="text" 
              className="input-field" 
              placeholder="username"
              value={username}
              onChange={(e) => { setUsername(e.target.value); setError(''); }}
              autoFocus
            />
          </div>

          <div className="input-group">
            <label className="input-label">كلمة المرور (PIN)</label>
            <input 
              type="password" 
              className="input-field" 
              placeholder="••••"
              style={{ textAlign: 'center', letterSpacing: '0.5em', fontSize: '1.5rem' }}
              value={pin}
              onChange={(e) => { setPin(e.target.value); setError(''); }}
            />
            {error && <span style={{ color: 'var(--accent-red)', fontSize: '0.85rem' }}>{error}</span>}
          </div>

          <Button type="submit" variant="primary" style={{ marginTop: '0.5rem' }} disabled={isSubmitting}>
            {isSubmitting ? 'جاري الدخول...' : 'دخول'}
          </Button>
        </form>
      </Card>
    </div>
  );
};
