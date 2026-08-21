// app/admin/page.tsx
'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useApp } from '../lib/AppContext';
import { fetchGraphQL } from '../lib/graphqlClient';
import { ROUTES } from '../lib/constants';
import { formatPrice } from '../lib/utils';

interface DashboardStats {
  totalUsers: number;
  totalOrders: number;
  totalBooks: number;
  totalRevenue: number;
}

const GET_DASHBOARD_STATS = `#graphql
  query GetDashboardStats {
    dashboardStats {
      totalUsers
      totalOrders
      totalBooks
      totalRevenue
    }
  }
`;

export default function AdminDashboardPage() {
  const { user, loading: authLoading } = useApp();
  const router = useRouter();

  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // RBAC: redirect if not admin
  useEffect(() => {
    if (!authLoading) {
      if (!user) {
        router.push(ROUTES.LOGIN);
      } else if (user.role !== 'ADMIN') {
        router.push(ROUTES.HOME);
      }
    }
  }, [user, authLoading, router]);

  // Fetch stats
  useEffect(() => {
    if (user && user.role === 'ADMIN') {
      const fetchStats = async () => {
        setLoading(true);
        setError(null);
        const { data, errors } = await fetchGraphQL<{ dashboardStats: DashboardStats }>(
          GET_DASHBOARD_STATS
        );
        if (errors) {
          setError(errors[0].message);
        } else if (data) {
          setStats(data.dashboardStats);
        }
        setLoading(false);
      };
      fetchStats();
    }
  }, [user]);

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-bg-main flex items-center justify-center font-mono text-[0.85rem] text-text-muted animate-pulse">
        loading dashboard...
      </div>
    );
  }

  if (!user || user.role !== 'ADMIN') {
    return null; // will redirect
  }

  if (error) {
    return (
      <div className="min-h-screen bg-bg-main flex flex-col items-center justify-center space-y-4 font-mono">
        <p className="text-text-muted italic font-serif text-[1.1rem]">could not load dashboard.</p>
        <p className="text-[0.85rem] text-text-muted">{error}</p>
        <Link href={ROUTES.HOME} className="text-[0.85rem] text-text-primary underline hover:text-accent-cta transition-editorial">
          return to catalog
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-bg-main text-text-primary selection:bg-accent-cta selection:text-white">
      <main className="max-w-7xl w-full mx-auto px-6 py-12 md:py-16">
        {/* Breadcrumb */}
        <div className="mb-12 select-none">
          <Link
            href={ROUTES.HOME}
            className="font-mono text-[0.85rem] text-text-muted hover:text-text-primary transition-editorial"
          >
            ← return to catalog ledger
          </Link>
        </div>

        {/* Page header */}
        <div className="mb-12">
          <h1 className="font-serif text-4xl md:text-5xl font-normal tracking-tight leading-[1.1]">
            admin // dashboard
          </h1>
          <p className="font-serif text-[1.1rem] text-text-muted mt-2 leading-relaxed">
            overview of the literary inventory and community metrics.
          </p>
        </div>

        {/* Stats Cards */}
        {stats && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="border border-border-subtle p-6 space-y-2">
              <p className="font-mono text-[0.75rem] uppercase tracking-wider text-text-muted">total users</p>
              <p className="font-serif text-3xl font-normal">{stats.totalUsers}</p>
            </div>
            <div className="border border-border-subtle p-6 space-y-2">
              <p className="font-mono text-[0.75rem] uppercase tracking-wider text-text-muted">total orders</p>
              <p className="font-serif text-3xl font-normal">{stats.totalOrders}</p>
            </div>
            <div className="border border-border-subtle p-6 space-y-2">
              <p className="font-mono text-[0.75rem] uppercase tracking-wider text-text-muted">total books</p>
              <p className="font-serif text-3xl font-normal">{stats.totalBooks}</p>
            </div>
            <div className="border border-border-subtle p-6 space-y-2">
              <p className="font-mono text-[0.75rem] uppercase tracking-wider text-text-muted">total revenue</p>
              <p className="font-serif text-3xl font-normal">{formatPrice(stats.totalRevenue)}</p>
            </div>
          </div>
        )}

        {/* Quick action links */}
        <div className="mt-16 border-t border-border-subtle pt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Link
            href={ROUTES.ADMIN_BOOKS}
            className="border border-border-subtle p-4 text-center hover:border-text-primary transition-editorial font-mono text-[0.85rem] text-text-primary"
          >
            manage books
          </Link>
          <Link
            href={ROUTES.ADMIN_ORDERS}
            className="border border-border-subtle p-4 text-center hover:border-text-primary transition-editorial font-mono text-[0.85rem] text-text-primary"
          >
            manage orders
          </Link>
          <Link
            href={ROUTES.ADMIN_USERS}
            className="border border-border-subtle p-4 text-center hover:border-text-primary transition-editorial font-mono text-[0.85rem] text-text-primary"
          >
            manage users
          </Link>
          <Link
            href={ROUTES.ADMIN_CATEGORIES}
            className="border border-border-subtle p-4 text-center hover:border-text-primary transition-editorial font-mono text-[0.85rem] text-text-primary"
          >
            manage categories
          </Link>
        </div>
      </main>
    </div>
  );
}