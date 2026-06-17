// app/orders/page.tsx
'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useApp } from '../lib/AppContext';
import { fetchGraphQL } from '../lib/graphqlClient';

interface OrderItem {
  id: string;
  quantity: number;
  price: number;
  book: {
    id: string;
    title: string;
    author: string;
  };
}

interface Order {
  id: string;
  totalAmount: number;
  status: 'PENDING' | 'PROCESSING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';
  createdAt: string;
  items: OrderItem[];
}

interface OrdersQueryResponse {
  getUserOrders: Order[];
}

const statusColorMap: Record<Order['status'], string> = {
  PENDING: 'text-text-muted',
  PROCESSING: 'text-accent-cta',
  SHIPPED: 'text-accent-cta',
  DELIVERED: 'text-green-700',
  CANCELLED: 'text-red-600',
};

export default function OrdersPage() {
  const { user, loading: authLoading } = useApp();
  const router = useRouter();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Redirect if not authenticated
  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login');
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
        <Link href="/" className="text-[0.85rem] text-text-primary underline hover:text-accent-cta transition-editorial">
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
            href="/"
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
              href="/"
              className="font-mono text-[0.85rem] text-accent-cta underline mt-4 inline-block"
            >
              explore the catalog
            </Link>
          </div>
        ) : (
          <div className="max-w-3xl space-y-12">
            {orders.map((order) => (
              <div
                key={order.id}
                className="border border-border-subtle bg-bg-main p-6 md:p-8 space-y-6"
              >
                {/* Order header: ID, date, status, total */}
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border-subtle pb-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-[0.75rem] text-text-muted">
                        order #{order.id.slice(0, 8)}
                      </span>
                      <span
                        className={`font-mono text-[0.7rem] uppercase tracking-wider px-2 py-0.5 border ${statusColorMap[order.status]}`}
                      >
                        {order.status.toLowerCase()}
                      </span>
                    </div>
                    <time
                      dateTime={order.createdAt}
                      className="font-mono text-[0.75rem] text-text-muted block"
                    >
                      {new Date(order.createdAt).toLocaleDateString('en-US', {
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric',
                      })}
                    </time>
                  </div>
                  <div className="text-right">
                    <span className="font-mono text-[1.1rem] font-medium text-text-primary">
                      ${order.totalAmount.toFixed(2)}
                    </span>
                  </div>
                </div>

                {/* Items list */}
                <div className="space-y-3">
                  {order.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between text-[0.85rem] border-b border-dashed border-border-subtle pb-3 last:border-0"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="font-serif font-medium text-text-primary truncate">
                          {item.book.title}
                        </p>
                        <p className="font-mono text-[0.7rem] text-text-muted">
                          by {item.book.author.toLowerCase()} · qty: {item.quantity}
                        </p>
                      </div>
                      <span className="font-mono text-text-primary whitespace-nowrap ml-4">
                        ${(item.price * item.quantity).toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Footer: total again? */}
                <div className="pt-2 border-t border-border-subtle text-right">
                  <span className="font-mono text-[0.75rem] text-text-muted">
                    total: ${order.totalAmount.toFixed(2)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}