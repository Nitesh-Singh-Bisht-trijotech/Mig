import { FormEvent, useState } from 'react';
import { api } from './api';
import type { AppConfig, User } from './types';

export default function Auth({ cfg, onUser }: { cfg: AppConfig; onUser: (u: User) => void }) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      onUser(await (mode === 'login' ? api.login : api.register)(username.trim(), password));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const field = 'w-full rounded-lg border border-line bg-card px-3 py-2.5 outline-none focus:border-accent';
  return (
    <div className="flex min-h-full items-center justify-center p-6">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4">
        <h1 className="font-serif text-3xl font-semibold">{mode === 'login' ? 'Sign in' : 'Create your account'}</h1>
        <p className="text-muted">Specialized SAP BW to Business Data Cloud (BDC) migration architect. Assess landscapes, compare routes, and build validated plans.</p>
        <label className="block">
          <span className="mb-1 block text-sm text-muted">Username</span>
          <input className={field} value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" required minLength={3} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm text-muted">Password</span>
          <input className={field} type="password" value={password} onChange={(e) => setPassword(e.target.value)}
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={8} />
          {mode === 'register' && <span className="mt-1 block text-sm text-muted">At least 8 characters.</span>}
        </label>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <button disabled={busy} className="w-full rounded-lg bg-accent px-4 py-2.5 font-medium text-white disabled:opacity-60">
          {busy ? 'Please wait...' : mode === 'login' ? 'Sign in' : 'Create account'}
        </button>
        {cfg.allow_registration && (
          <button type="button" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }}
            className="w-full text-sm text-muted underline underline-offset-2">
            {mode === 'login' ? 'New here? Create an account' : 'Have an account? Sign in'}
          </button>
        )}
      </form>
    </div>
  );
}
