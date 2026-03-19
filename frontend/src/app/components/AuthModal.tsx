'use client';

import { useState, useEffect } from 'react';
import { Mail, ShieldCheck, ArrowRight, Loader2, X } from 'lucide-react';
import Cookies from 'js-cookie';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (user: { email: string }) => void;
}

export default function AuthModal({ isOpen, onClose, onSuccess }: AuthModalProps) {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'email' | 'otp'>('email');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('http://localhost:3001/api/auth/request-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to send OTP');
      setStep('otp');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('http://localhost:3001/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, code }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Invalid code');
      
      Cookies.set('auth_token', data.token, { expires: 7 });
      localStorage.setItem('user', JSON.stringify(data.user));
      onSuccess(data.user);
      onClose();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300">
      <div className="premium-card w-full max-w-md p-8 relative overflow-hidden bg-[var(--card)] border-[var(--border)]">
        <button 
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-full hover:bg-[var(--muted)] text-[var(--muted-foreground)] transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-[var(--primary)]/10 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-[var(--primary)]/20">
            {step === 'email' ? (
              <Mail className="w-8 h-8 text-[var(--primary)]" />
            ) : (
              <ShieldCheck className="w-8 h-8 text-[var(--primary)]" />
            )}
          </div>
          <h2 className="text-2xl font-black text-[var(--foreground)] tracking-tight">
            {step === 'email' ? 'Welcome Back' : 'Verify Identity'}
          </h2>
          <p className="text-[var(--muted-foreground)] mt-2">
            {step === 'email' 
              ? 'Enter your email to receive a secure login code.' 
              : `We've sent a 6-digit code to ${email}`}
          </p>
        </div>

        <form onSubmit={step === 'email' ? handleRequestOtp : handleVerifyOtp} className="space-y-4">
          {step === 'email' ? (
            <div className="space-y-1">
              <label className="text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)] ml-1">
                Email Address
              </label>
              <input
                type="email"
                required
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="premium-input w-full bg-[var(--muted)]/30"
              />
            </div>
          ) : (
            <div className="space-y-1 text-center">
              <label className="text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
                Secure Code
              </label>
              <input
                type="text"
                required
                maxLength={6}
                placeholder="000000"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                className="premium-input text-center text-2xl font-black tracking-[1em] h-16 bg-[var(--muted)]/30"
              />
            </div>
          )}

          {error && (
            <p className="text-sm text-red-500 font-medium text-center animate-in slide-in-from-top-1">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="premium-button w-full h-14 group"
          >
            {loading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <>
                {step === 'email' ? 'Send Code' : 'Verify & Sign In'}
                {!loading && <ArrowRight className="w-4 h-4 ml-2 group-hover:translate-x-1 transition-transform" />}
              </>
            )}
          </button>

          {step === 'otp' && (
            <button
              type="button"
              onClick={() => setStep('email')}
              className="w-full text-sm font-bold text-[var(--muted-foreground)] hover:text-[var(--primary)] transition-colors py-2"
            >
              Back to Email
            </button>
          )}
        </form>

        <p className="text-[10px] text-center text-[var(--muted-foreground)] mt-8 uppercase tracking-widest font-bold">
          Protected by BaseAnalytics Auth
        </p>
      </div>
    </div>
  );
}
