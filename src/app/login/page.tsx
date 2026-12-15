'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Mail, Lock, AlertCircle } from 'lucide-react';
import Image from 'next/image';

// Local builds (.env.local) start with the operator credentials already in the
// fields, so signing in is one click. The flag is absent from the deployed
// environment, so the public console never prefills or reveals a password.
const DEV_MODE = process.env.NEXT_PUBLIC_DEV_CREDENTIALS === 'true';

export default function LoginPage() {
  const [email, setEmail] = useState(DEV_MODE ? (process.env.NEXT_PUBLIC_DEV_EMAIL ?? '') : '');
  const [password, setPassword] = useState(DEV_MODE ? (process.env.NEXT_PUBLIC_DEV_PASSWORD ?? '') : '');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || 'Login failed');
        setLoading(false);
      } else {
        router.push('/dashboard');
      }
    } catch {
      setError('Login failed. Please try again.');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[hsl(var(--background))] flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-violet-100 ring-1 ring-violet-200 mb-4">
            <Image src="/ainos-alpha.png" alt="AINOS" width={34} height={34} className="object-contain" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[hsl(var(--foreground))] mb-2">AINOS</h1>
          <p className="text-sm sm:text-base text-[hsl(var(--muted-foreground))]">Admin console - sign in to manage the platform</p>
        </div>

        <div className="bg-[hsl(var(--card))] rounded-2xl shadow-xl border border-[hsl(var(--border))] p-6 sm:p-8">
          <form onSubmit={handleSubmit} className="space-y-6">
            {error && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                <p className="text-sm text-red-600">{error}</p>
              </div>
            )}

            <div>
              <label htmlFor="email" className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[hsl(var(--muted-foreground))]" />
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-11 pr-4 py-3 border border-[hsl(var(--border))] bg-[hsl(var(--background))] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#5b21b6]/40 focus:border-[#5b21b6] transition-all text-[hsl(var(--foreground))] placeholder:text-[hsl(var(--muted-foreground))]"
                  placeholder="admin@ainos.io"
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-[hsl(var(--foreground))] mb-2">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[hsl(var(--muted-foreground))]" />
                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-11 pr-4 py-3 border border-[hsl(var(--border))] bg-[hsl(var(--background))] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#5b21b6]/40 focus:border-[#5b21b6] transition-all text-[hsl(var(--foreground))] placeholder:text-[hsl(var(--muted-foreground))]"
                  placeholder="Enter your password"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn btn-primary w-full py-3 text-base"
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          {/* Dev credentials. The operator password is live, so nothing here is
              hardcoded: the block renders only when NEXT_PUBLIC_DEV_CREDENTIALS
              is set to "true" at build time. That flag lives in .env.local, which
              is git-ignored and absent from the deployed environment, so the
              console never ships its own login details. */}
          {process.env.NEXT_PUBLIC_DEV_CREDENTIALS === 'true' && (
            <div className="mt-6 p-4 bg-violet-100 border border-violet-200 rounded-lg">
              <p className="text-xs font-semibold text-violet-600 mb-2">Dev Credentials</p>
              <div className="space-y-1 text-xs text-[hsl(var(--muted-foreground))]">
                <p>
                  <span className="text-violet-600">Email:</span>{' '}
                  {process.env.NEXT_PUBLIC_DEV_EMAIL}
                </p>
                <p>
                  <span className="text-violet-600">Password:</span>{' '}
                  {process.env.NEXT_PUBLIC_DEV_PASSWORD}
                </p>
              </div>
            </div>
          )}

          <div className="mt-4 pt-4 border-t border-[hsl(var(--border))]">
            <p className="text-xs text-[hsl(var(--muted-foreground))] text-center">
              Admin access only. Authorized personnel only.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}