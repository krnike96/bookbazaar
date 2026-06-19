// app/admin/orders/page.tsx
'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useApp } from '../../lib/AppContext';
import { fetchGraphQL } from '../../lib/graphqlClient';

// --- Types ---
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
  userId: string;
  user: {
    id: string;
    name: string;
    email: string;
  };
  totalAmount: number;
  status: 'PENDING' | 'PROCESSING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';
  createdAt: string;
  items: OrderItem[];
}

// --- Queries & Mutations ---
const GET_ORDERS_QUERY = `#graphql
  query GetAdminOrders($status: OrderStatus) {
    orders(status: $status) {
      id
      userId
      user {
        id
        name
        email
      }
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

const UPDATE_ORDER_STATUS = `#graphql
  mutation UpdateOrderStatus($id: ID!, $status: OrderStatus!) {
    updateOrderStatus(id: $id, status: $status) {
      id
      status
    }
  }
`;

const statusColorMap: Record<Order['status'], string> = {
  PENDING: 'text-text-muted',
  PROCESSING: 'text-accent-cta',
  SHIPPED: 'text-accent-cta',
  DELIVERED: 'text-green-700',
  CANCELLED: 'text-red-600',
};

const statusOptions: Order['status'][] = ['PENDING', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'];

export default function AdminOrdersPage() {
  const { user, loading: authLoading } = useApp();
  const router = useRouter();

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // RBAC: redirect if not admin
  useEffect(() => {
    if (!authLoading) {
      if (!user) {
        router.push('/login');
      } else if (user.role !== 'ADMIN') {
        router.push('/');
      }
    }
  }, [user, authLoading, router]);

  // Fetch orders
  const fetchOrders = async (status?: string) => {
    setLoading(true);
    setError(null);
    const variables = status ? { status } : {};
    const { data, errors } = await fetchGraphQL<{ orders: Order[] }>(GET_ORDERS_QUERY, variables);
    if (errors) {
      setError(errors[0].message);
    } else if (data) {
      setOrders(data.orders);
    }
    setLoading(false);
  };

  useEffect(() => {
    if (user && user.role === 'ADMIN') {
      fetchOrders();
    }
  }, [user]);

  // Handle status filter change
  const handleFilterChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    setStatusFilter(val);
    fetchOrders(val || undefined);
  };

  // Handle status update
  const handleStatusUpdate = async (orderId: string, newStatus: Order['status']) => {
    setUpdatingId(orderId);
    const { errors } = await fetchGraphQL(UPDATE_ORDER_STATUS, { id: orderId, status: newStatus });
    if (errors) {
      alert(`Failed to update status: ${errors[0].message}`);
    } else {
      // Refresh orders
      await fetchOrders(statusFilter || undefined);
    }
    setUpdatingId(null);
  };

  // Loading & auth
  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-bg-main flex items-center justify-center font-mono text-[0.85rem] text-text-muted animate-pulse">
        loading order ledger...
      </div>
    );
  }

  if (!user || user.role !== 'ADMIN') {
    return null; // will redirect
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
        <div className="flex flex-wrap items-center justify-between gap-4 mb-12">
          <div>
            <h1 className="font-serif text-4xl md:text-5xl font-normal tracking-tight leading-[1.1]">
              admin // order management
            </h1>
            <p className="font-serif text-[1.1rem] text-text-muted mt-2 leading-relaxed">
              oversee and update the status of customer orders.
            </p>
          </div>
          <div className="flex items-center gap-4">
            <label className="font-mono text-[0.75rem] text-text-muted uppercase">filter by status</label>
            <select
              value={statusFilter}
              onChange={handleFilterChange}
              className="bg-transparent border border-border-subtle focus:border-text-primary text-text-primary font-mono text-[0.85rem] px-3 py-1.5 outline-none"
              style={{ borderRadius: '0px' }}
            >
              <option value="">all orders</option>
              {statusOptions.map((s) => (
                <option key={s} value={s}>
                  {s.toLowerCase()}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Error display */}
        {error && (
          <div className="mb-8 p-4 border border-accent-cta bg-accent-cta/5 text-accent-cta font-mono text-[0.85rem]">
            error: {error}
          </div>
        )}

        {/* Orders table */}
        {orders.length === 0 ? (
          <div className="py-16 text-center border border-dashed border-border-subtle">
            <p className="font-serif text-[1rem] text-text-muted italic">
              no orders found.
            </p>
          </div>
        ) : (
          <div className="border border-border-subtle overflow-x-auto">
            <table className="w-full text-left font-mono text-[0.85rem]">
              <thead className="bg-border-subtle text-text-muted uppercase text-[0.7rem] tracking-wider">
                <tr>
                  <th className="px-4 py-3 font-normal">order id</th>
                  <th className="px-4 py-3 font-normal">customer</th>
                  <th className="px-4 py-3 font-normal">total</th>
                  <th className="px-4 py-3 font-normal">status</th>
                  <th className="px-4 py-3 font-normal">date</th>
                  <th className="px-4 py-3 font-normal text-right">actions</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order, idx) => (
                  <tr
                    key={order.id}
                    className={`border-b border-border-subtle ${idx % 2 === 0 ? 'bg-bg-main' : 'bg-[#f8f6f2]'}`}
                  >
                    <td className="px-4 py-3 text-text-muted text-[0.7rem]">{order.id.slice(0, 8)}</td>
                    <td className="px-4 py-3">
                      <div className="font-serif font-medium">{order.user.name}</div>
                      <div className="text-text-muted text-[0.7rem]">{order.user.email}</div>
                    </td>
                    <td className="px-4 py-3 font-medium">${order.totalAmount.toFixed(2)}</td>
                    <td className="px-4 py-3">
                      <span className={`font-mono text-[0.7rem] uppercase tracking-wider px-2 py-0.5 border ${statusColorMap[order.status]}`}>
                        {order.status.toLowerCase()}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-text-muted text-[0.75rem]">
                      {new Date(order.createdAt).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <select
                        value={order.status}
                        onChange={(e) => handleStatusUpdate(order.id, e.target.value as Order['status'])}
                        disabled={updatingId === order.id}
                        className="bg-transparent border border-border-subtle focus:border-text-primary text-text-primary font-mono text-[0.75rem] px-2 py-1 outline-none"
                        style={{ borderRadius: '0px' }}
                      >
                        {statusOptions.map((s) => (
                          <option key={s} value={s}>
                            {s.toLowerCase()}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}