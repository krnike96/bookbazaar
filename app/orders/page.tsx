// app/orders/page.tsx
'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import OrderCard, { Order } from '../components/OrderCard';
import { useApp } from '../lib/AppContext';
import { fetchGraphQL } from '../lib/graphqlClient';
import { ROUTES } from '../lib/constants';

interface OrdersQueryResponse {
  getUserOrders: Order[];
}

export default function OrdersPage() {
  const { user, loading: authLoading } = useApp();
  const router = useRouter();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Redirect if not authenticated
  useEffect(() => {
    if (!authLoading && !user) {
      router.push(ROUTES.LOGIN);
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    let isMounted = true;

    const fetchOrders = async () => {
      if (!user) return;

      const query = `#graphql
        query GetUserOrders {
          getUserOrders {
            id
            totalAmount
            status
            createdAt
            statusHistory {
              id
              status
              note
              createdAt
            }
            items {
              id
              quantity
              price
              book {
                id
                title
                author
              }
            }
          }
        }
      `;

      const { data, errors } = await fetchGraphQL<OrdersQueryResponse>(query);
      if (isMounted) {
        if (errors) {
          setError(errors[0]?.message || 'Failed to load orders.');
        } else if (data?.getUserOrders) {
          setOrders(data.getUserOrders);
        }
        setLoading(false);
      }
    };

    fetchOrders();

    return () => {
      isMounted = false;
    };
  }, [user]);

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-bg-main flex items-center justify-center font-mono text-[0.85rem] text-text-muted animate-pulse">
        loading your order ledger...
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-bg-main flex flex-col items-center justify-center space-y-4 font-mono">
        <p className="text-text-muted italic font-serif text-[1.1rem]">could not load orders.</p>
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
        <div className="max-w-3xl mb-12">
          <h1 className="font-serif text-4xl md:text-5xl font-normal tracking-tight leading-[1.1]">
            order history //
          </h1>
          <p className="font-serif text-[1.1rem] text-text-muted mt-2 leading-relaxed">
            a chronicle of your past acquisitions.
          </p>
        </div>

        {/* Orders list */}
        {orders.length === 0 ? (
          <div className="max-w-3xl py-16 text-center border border-dashed border-border-subtle">
            <p className="font-serif text-[1.1rem] text-text-muted italic">
              you have not placed any orders yet.
            </p>
            <Link
              href={ROUTES.HOME}
              className="font-mono text-[0.85rem] text-accent-cta underline mt-4 inline-block"
            >
              explore the catalog
            </Link>
          </div>
        ) : (
          <div className="max-w-3xl space-y-12">
            {orders.map((order) => (
              <OrderCard key={order.id} order={order} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}