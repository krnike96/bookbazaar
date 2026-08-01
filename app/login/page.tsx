'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useApp } from '../lib/AppContext';
import { fetchGraphQL } from '../lib/graphqlClient';
import { BOOKBAZAAR_TOKEN_KEY, ROUTES } from '../lib/constants';

interface LoginMutationResponse {
  login: {
    token: string;
    user: {
      id: string;
      name: string;
      email: string;
      role: string;
    };
  };
}

export default function LoginPage() {
  const { user, refreshSession } = useApp();
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Guard against logged-in users visiting auth pages
  useEffect(() => {
    let isMounted = true;
    const checkUserStatus = async () => {
      await Promise.resolve();
      if (isMounted && user) {
        // Redirect admin users to /admin, others to /
        if (user.role === 'ADMIN') {
          router.push(ROUTES.ADMIN);
        } else {
          router.push(ROUTES.HOME);
        }
      }
    };
    checkUserStatus();
    return () => {
      isMounted = false;
    };
  }, [user, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);

    const mutation = `#graphql
      mutation ExecuteUserLogin($input: LoginInput!) {
        login(input: $input) {
          token
          user {
            id
            name
            email
            role
          }
        }
      }
    `;

    const { data, errors } = await fetchGraphQL<LoginMutationResponse>(mutation, {
      input: {
        email,
        password,
      }
    });

    if (errors && errors.length > 0) {
      setErrorMsg(errors[0].message.toLowerCase());
      setSubmitting(false);
    } else if (data?.login?.token) {
      localStorage.setItem(BOOKBAZAAR_TOKEN_KEY, data.login.token);
      await refreshSession();
      // After refreshing session, we'll redirect based on role
      // The useEffect above will handle the redirect once user is set
      if (data.login.user.role === 'ADMIN') {
        router.push(ROUTES.ADMIN);
      } else {
        router.push(ROUTES.HOME);
      }
    } else {
      setErrorMsg('invalid ledger authentication handshake returned.');
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-bg-main flex flex-col justify-center items-center px-6 selection:bg-accent-cta selection:text-white">
      {/* Top Meta Link Home Bar */}
      <div className="mb-8 select-none">
        <Link href={ROUTES.HOME} className="font-mono text-[0.85rem] text-text-muted hover:text-text-primary transition-editorial">
          ← return to catalog ledger
        </Link>
      </div>

      {/* Structural Login Card Case */}
      <div className="w-full max-w-md border border-border-subtle bg-bg-main p-8 md:p-10">
        <div className="space-y-2 mb-8 text-center md:text-left">
          <h2 className="font-serif text-2xl font-normal text-text-primary">
            sign in to bazaar //
          </h2>
          <p className="font-mono text-[0.75rem] text-text-muted">
            enter credentials to open secure sessions
          </p>
        </div>

        {errorMsg && (
          <div className="mb-6 p-3 border border-accent-cta bg-accent-cta/5 text-accent-cta font-mono text-[0.8rem]">
            error: {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-1">
            <label className="block font-mono text-[0.75rem] text-text-muted">
              email entry text
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="user@domain.com"
              className="w-full bg-transparent border border-border-subtle focus:border-text-primary text-text-primary px-3 py-2 transition-editorial"
              style={{ borderRadius: '0px' }}
            />
          </div>

          <div className="space-y-1">
            <label className="block font-mono text-[0.75rem] text-text-muted">
              secure passcode
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full bg-transparent border border-border-subtle focus:border-text-primary text-text-primary px-3 py-2 transition-editorial"
              style={{ borderRadius: '0px' }}
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-text-primary text-bg-main font-mono text-[0.85rem] tracking-wider py-3 transition-editorial hover:bg-accent-cta disabled:bg-text-muted select-none cursor-pointer uppercase"
            style={{ borderRadius: '0px' }}
          >
            {submitting ? 'authenticating...' : 'execute session entry'}
          </button>
        </form>

        <div className="mt-8 pt-6 border-t border-border-subtle text-center">
          <p className="font-mono text-[0.75rem] text-text-muted">
            new register?{' '}
            <Link href={ROUTES.SIGNUP} className="text-text-primary hover:text-accent-cta underline transition-editorial">
              create account ledger
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}