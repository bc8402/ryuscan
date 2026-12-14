'use client';
import { useEffect, useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';

export default function Login() {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState('email');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('e') === 'link')
      setMsg('That sign-in link expired or was opened in a different browser. Type the code instead, or get a new one.');
  }, []);

  async function send(e) {
    e.preventDefault();
    setBusy(true);
    setMsg('');
    const { error } = await supabaseBrowser().auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: window.location.origin + '/auth/callback' },
    });
    setBusy(false);
    if (error) return setMsg(error.message || "Couldn't send the email. Try again.");
    setStep('code');
  }

  async function verify(e) {
    e.preventDefault();
    setBusy(true);
    setMsg('');
    const { error } = await supabaseBrowser().auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' });
    setBusy(false);
    if (error) return setMsg('That code didn’t work. Check it, or send a new one.');
    window.location.href = '/';
  }

  return (
    <main className="dk login">
      <form className="lbox" onSubmit={step === 'email' ? send : verify}>
        <div className="brandp pill" style={{ justifySelf: 'start' }}>
          <SlabMark />
          RyuScan
        </div>
        <h1>{step === 'email' ? 'Sign in' : 'Check your email'}</h1>
        {step === 'email' ? (
          <>
            <p className="mut">We'll email you a sign-in link and a 6-digit code. No password needed.</p>
            <label>
              Email
              <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            <button className="btn r" disabled={busy}>
              {busy ? 'Sending…' : 'Email me a sign-in code'}
            </button>
          </>
        ) : (
          <>
            <p className="mut">
              We sent a link and a code to {email}. Tap the link, or type the code here.
            </p>
            <label>
              6-digit code
              <input
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={10}
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </label>
            <button className="btn r" disabled={busy || code.trim().length < 6}>
              {busy ? 'Checking…' : 'Sign in'}
            </button>
            <button type="button" className="btn g" onClick={() => setStep('email')}>
              Use a different email
            </button>
          </>
        )}
        {msg ? <p className="err">{msg}</p> : null}
      </form>
    </main>
  );
}

function SlabMark() {
  return (
    <svg viewBox="0 0 26 34" aria-hidden="true">
      <rect x="1" y="1" width="24" height="32" rx="3" fill="none" stroke="#ff3d52" strokeWidth="2.4" />
      <rect x="4" y="4" width="18" height="6" rx="1" fill="#ff3d52" />
      <rect x="5" y="13" width="16" height="17" rx="1" fill="none" stroke="#ff3d52" strokeWidth="1.8" />
    </svg>
  );
}
