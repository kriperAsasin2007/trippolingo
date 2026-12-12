'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { signIn, signUp } from '@/lib/auth-client';

type Mode = 'sign-in' | 'sign-up';

type Props = {
  mode: Mode;
  redirectTo: string;
  googleEnabled: boolean;
  notice?: string;
};

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" aria-hidden>
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.5c-.24 1.4-1.7 4.1-5.5 4.1-3.3 0-6-2.7-6-6.1s2.7-6.1 6-6.1c1.9 0 3.2.8 3.9 1.5l2.7-2.6C16.9 3.3 14.7 2.3 12 2.3 6.6 2.3 2.3 6.6 2.3 12s4.3 9.7 9.7 9.7c5.6 0 9.3-3.9 9.3-9.5 0-.6-.1-1.1-.2-1.6H12z"
      />
    </svg>
  );
}

export function AuthForm({ mode, redirectTo, googleEnabled, notice }: Props) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const isSignUp = mode === 'sign-up';

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);
    const form = new FormData(event.currentTarget);
    const email = String(form.get('email') ?? '');
    const password = String(form.get('password') ?? '');
    const { error: authError } = isSignUp
      ? await signUp.email({
          name: String(form.get('name') ?? ''),
          email,
          password,
        })
      : await signIn.email({ email, password });
    if (authError) {
      setError(authError.message ?? 'Something went wrong. Please try again.');
      setPending(false);
      return;
    }
    router.replace(redirectTo);
    router.refresh();
  }

  async function onGoogle() {
    setError(null);
    setPending(true);
    const { error: authError } = await signIn.social({
      provider: 'google',
      callbackURL: redirectTo,
    });
    if (authError) {
      setError(authError.message ?? 'Google sign-in failed.');
      setPending(false);
    }
  }

  const switchHref = `${isSignUp ? '/sign-in' : '/sign-up'}${
    redirectTo !== '/' ? `?redirect=${encodeURIComponent(redirectTo)}` : ''
  }`;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1 text-center">
        <h1 className="text-xl font-semibold">
          {isSignUp ? 'Create your account' : 'Welcome back'}
        </h1>
        <p className="text-sm text-fg-muted">
          {isSignUp
            ? 'Start learning with Trippolingo.'
            : 'Sign in to continue learning.'}
        </p>
      </div>

      {notice && (
        <output className="block rounded-lg bg-accent-soft px-3 py-2 text-sm text-accent">
          {notice}
        </output>
      )}

      <Button
        variant="secondary"
        onClick={onGoogle}
        disabled={pending || !googleEnabled}
        title={googleEnabled ? undefined : 'Google sign-in is not configured'}
      >
        <GoogleIcon />
        Continue with Google
      </Button>

      <div className="flex items-center gap-3 text-xs text-fg-subtle">
        <span className="h-px flex-1 bg-line" />
        or
        <span className="h-px flex-1 bg-line" />
      </div>

      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        {isSignUp && (
          <Field
            label="Name"
            id="name"
            name="name"
            autoComplete="name"
            required
            maxLength={100}
          />
        )}
        <Field
          label="Email"
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
        />
        <Field
          label="Password"
          id="password"
          name="password"
          type="password"
          autoComplete={isSignUp ? 'new-password' : 'current-password'}
          required
          minLength={8}
        />
        {error && (
          <p
            role="alert"
            className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger"
          >
            {error}
          </p>
        )}
        <Button type="submit" disabled={pending}>
          {pending ? 'Please wait…' : isSignUp ? 'Create account' : 'Sign in'}
        </Button>
      </form>

      <p className="text-center text-sm text-fg-muted">
        {isSignUp ? 'Already have an account? ' : 'New to Trippolingo? '}
        <Link
          href={switchHref}
          className="font-medium text-accent hover:text-accent-hover"
        >
          {isSignUp ? 'Sign in' : 'Create one'}
        </Link>
      </p>
    </div>
  );
}
