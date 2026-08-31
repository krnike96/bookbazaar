// app/admin/orders/page.tsx
'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useApp } from '../../lib/AppContext';
import { fetchGraphQL } from '../../lib/graphqlClient';
import { ROUTES, ORDER_STATUS_OPTIONS, ORDER_STATUS_COLORS, DEFAULT_PAGE_SIZE, PAGE_SIZE_OPTIONS } from '../../lib/constants';
import { formatPrice, formatDateShort } from '../../lib/utils';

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

interface AdminOrdersResponse {
  adminOrders: {
    items: Order[];
    totalCount: number;
  };
}

// --- Queries & Mutations ---
const GET_ADMIN_ORDERS = `#graphql
  query GetAdminOrders(
    $status: OrderStatus
    $skip: Int
    $take: Int
    $sortField: String
    $sortOrder: SortOrder
    $search: String
  ) {
    adminOrders(
      status: $status
      skip: $skip
      take: $take
      sortField: $sortField
      sortOrder: $sortOrder
      search: $search
    ) {
      items {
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
      totalCount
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

const BULK_UPDATE_ORDER_STATUS = `#graphql
  mutation BulkUpdateOrderStatus($orderIds: [ID!]!, $status: OrderStatus!) {
    bulkUpdateOrderStatus(orderIds: $orderIds, status: $status) {
      id
      status
    }
  }
`;

export default function AdminOrdersPage() {
  const { user, loading: authLoading } = useApp();
  const router = useRouter();

  const [orders, setOrders] = useState<Order[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [initialLoading, setInitialLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkStatus, setBulkStatus] = useState<string>('');
  const [bulkUpdating, setBulkUpdating] = useState(false);

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [sortField, setSortField] = useState<string>('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchInput), 400);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    setPage(0);
  }, [debouncedSearch]);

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

  // Fetch orders
  const fetchOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    setSelectedIds(new Set());
    const variables: any = {
      skip: page * pageSize,
      take: pageSize,
      sortField,
      sortOrder: sortOrder.toUpperCase(), // convert to uppercase for GraphQL enum
    };
    if (statusFilter) variables.status = statusFilter;
    if (debouncedSearch) variables.search = debouncedSearch;

    const { data, errors } = await fetchGraphQL<AdminOrdersResponse>(GET_ADMIN_ORDERS, variables);
    if (errors) {
      setError(errors[0].message);
    } else if (data) {
      setOrders(data.adminOrders.items);
      setTotalCount(data.adminOrders.totalCount);
    }
    setLoading(false);
    setInitialLoading(false);
  }, [page, pageSize, sortField, sortOrder, statusFilter, debouncedSearch]);

  useEffect(() => {
    if (user && user.role === 'ADMIN') {
      fetchOrders();
    }
  }, [user, fetchOrders]);

  // Handle status filter change
  const handleFilterChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setStatusFilter(e.target.value);
    setPage(0);
  };

  // Handle status update
  const handleStatusUpdate = async (orderId: string, newStatus: Order['status']) => {
    setUpdatingId(orderId);
    const { errors } = await fetchGraphQL(UPDATE_ORDER_STATUS, { id: orderId, status: newStatus });
    if (errors) {
      alert(`Failed to update status: ${errors[0].message}`);
    } else {
      await fetchOrders();
    }
    setUpdatingId(null);
  };

  // Selection handlers
  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedIds(new Set(orders.map((o) => o.id)));
    } else {
      setSelectedIds(new Set());
    }
  };

  const handleToggleSelectOrder = (orderId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(orderId)) {
        next.delete(orderId);
      } else {
        next.add(orderId);
      }
      return next;
    });
  };

  const handleBulkStatusUpdate = async () => {
    if (!bulkStatus || selectedIds.size === 0) return;
    setBulkUpdating(true);
    const { errors } = await fetchGraphQL(BULK_UPDATE_ORDER_STATUS, {
      orderIds: Array.from(selectedIds),
      status: bulkStatus,
    });
    if (errors) {
      alert(`Failed to update orders: ${errors[0].message}`);
    } else {
      await fetchOrders();
      setSelectedIds(new Set());
      setBulkStatus('');
    }
    setBulkUpdating(false);
  };

  // Pagination controls
  const totalPages = Math.ceil(totalCount / pageSize);
  const canPrevious = page > 0;
  const canNext = page < totalPages - 1;

  const goToPage = (newPage: number) => {
    if (newPage >= 0 && newPage < totalPages) {
      setPage(newPage);
    }
  };

  // Sorting handler
  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
    setPage(0);
  };

  // Loading & auth
  if (authLoading || initialLoading) {
    return (
      <div className="min-h-screen bg-bg-main flex items-center justify-center font-mono text-[0.85rem] text-text-muted animate-pulse">
        loading order ledger...
      </div>
    );
  }

  if (!user || user.role !== 'ADMIN') {
    return null;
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
          <div className="flex flex-wrap items-center gap-4">
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="search by order ID, name, or email..."
              className="bg-transparent border border-border-subtle focus:border-text-primary text-text-primary font-mono text-[0.85rem] px-3 py-1.5 outline-none placeholder:text-text-muted w-64 md:w-80"
              style={{ borderRadius: '0px' }}
            />
            {loading && (
              <span className="font-mono text-[0.7rem] text-text-muted animate-pulse">
                updating...
              </span>
            )}
            <div className="flex items-center gap-2">
              <label className="font-mono text-[0.75rem] text-text-muted uppercase">filter by status</label>
              <select
                value={statusFilter}
                onChange={handleFilterChange}
                className="bg-transparent border border-border-subtle focus:border-text-primary text-text-primary font-mono text-[0.85rem] px-3 py-1.5 outline-none"
                style={{ borderRadius: '0px' }}
              >
                <option value="">all orders</option>
                {ORDER_STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s.toLowerCase()}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Error display */}
        {error && (
          <div className="mb-8 p-4 border border-accent-cta bg-accent-cta/5 text-accent-cta font-mono text-[0.85rem]">
            error: {error}
          </div>
        )}

        {/* Bulk Action Bar */}
        {selectedIds.size > 0 && (
          <div className="flex flex-wrap items-center gap-4 mb-6 p-3 border border-border-subtle bg-bg-main select-none">
            <span className="font-mono text-[0.8rem] text-text-muted">
              {selectedIds.size} order{selectedIds.size === 1 ? '' : 's'} selected
            </span>
            <select
              value={bulkStatus}
              onChange={(e) => setBulkStatus(e.target.value)}
              className="bg-transparent border border-border-subtle focus:border-text-primary text-text-primary font-mono text-[0.8rem] px-2 py-1 outline-none cursor-pointer"
              style={{ borderRadius: '0px' }}
            >
              <option value="">set status to...</option>
              {ORDER_STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s.toLowerCase()}
                </option>
              ))}
            </select>
            <button
              onClick={handleBulkStatusUpdate}
              disabled={!bulkStatus || bulkUpdating}
              className="font-mono text-[0.8rem] uppercase border border-text-primary text-text-primary px-4 py-1 hover:bg-border-subtle transition-editorial cursor-pointer disabled:opacity-50"
              style={{ borderRadius: '0px' }}
            >
              {bulkUpdating ? 'updating...' : 'apply'}
            </button>
            <button
              onClick={() => setSelectedIds(new Set())}
              className="font-mono text-[0.8rem] text-text-muted hover:text-text-primary transition-editorial cursor-pointer"
            >
              clear selection
            </button>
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
          <div className={`border border-border-subtle overflow-x-auto transition-opacity ${loading ? 'opacity-50' : 'opacity-100'}`}>
            <table className="w-full text-left font-mono text-[0.85rem]">
              <thead className="bg-border-subtle text-text-muted uppercase text-[0.7rem] tracking-wider">
                <tr>
                  <th className="px-4 py-3 font-normal w-10">
                    <input
                      type="checkbox"
                      checked={orders.length > 0 && orders.every((o) => selectedIds.has(o.id))}
                      onChange={handleSelectAll}
                      className="cursor-pointer accent-text-primary"
                    />
                  </th>
                  <th className="px-4 py-3 font-normal">order id</th>
                  <th className="px-4 py-3 font-normal">customer</th>
                  <th
                    className="px-4 py-3 font-normal cursor-pointer hover:text-text-primary"
                    onClick={() => handleSort('totalAmount')}
                  >
                    total {sortField === 'totalAmount' && (sortOrder === 'asc' ? '↑' : '↓')}
                  </th>
                  <th
                    className="px-4 py-3 font-normal cursor-pointer hover:text-text-primary"
                    onClick={() => handleSort('status')}
                  >
                    status {sortField === 'status' && (sortOrder === 'asc' ? '↑' : '↓')}
                  </th>
                  <th
                    className="px-4 py-3 font-normal cursor-pointer hover:text-text-primary"
                    onClick={() => handleSort('createdAt')}
                  >
                    date {sortField === 'createdAt' && (sortOrder === 'asc' ? '↑' : '↓')}
                  </th>
                  <th className="px-4 py-3 font-normal text-right">actions</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order, idx) => (
                  <tr
                    key={order.id}
                    className={`border-b border-border-subtle ${idx % 2 === 0 ? 'bg-bg-main' : 'bg-[#f8f6f2]'}`}
                  >
                    <td className="px-4 py-3 w-10">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(order.id)}
                        onChange={() => handleToggleSelectOrder(order.id)}
                        className="cursor-pointer accent-text-primary"
                      />
                    </td>
                    <td className="px-4 py-3 text-text-muted text-[0.7rem]">{order.id.slice(0, 8)}</td>
                    <td className="px-4 py-3">
                      <div className="font-serif font-medium">{order.user.name}</div>
                      <div className="text-text-muted text-[0.7rem]">{order.user.email}</div>
                    </td>
                    <td className="px-4 py-3 font-medium">{formatPrice(order.totalAmount)}</td>
                    <td className="px-4 py-3">
                      <span className={`font-mono text-[0.7rem] uppercase tracking-wider px-2 py-0.5 border ${ORDER_STATUS_COLORS[order.status]}`}>
                        {order.status.toLowerCase()}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-text-muted text-[0.75rem]">
                      {formatDateShort(order.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <select
                        value={order.status}
                        onChange={(e) => handleStatusUpdate(order.id, e.target.value as Order['status'])}
                        disabled={updatingId === order.id}
                        className="bg-transparent border border-border-subtle focus:border-text-primary text-text-primary font-mono text-[0.75rem] px-2 py-1 outline-none"
                        style={{ borderRadius: '0px' }}
                      >
                        {ORDER_STATUS_OPTIONS.map((s) => (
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

        {/* Pagination controls */}
        {totalCount > 0 && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 font-mono text-[0.85rem]">
            <div>
              <span className="text-text-muted">
                showing {page * pageSize + 1} – {Math.min((page + 1) * pageSize, totalCount)} of {totalCount}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => goToPage(page - 1)}
                disabled={!canPrevious}
                className={`px-3 py-1 border transition-editorial ${canPrevious ? 'border-text-primary hover:bg-text-primary hover:text-bg-main' : 'border-border-subtle text-text-muted cursor-not-allowed'}`}
                style={{ borderRadius: '0px' }}
              >
                previous
              </button>
              <span className="px-2">
                {page + 1} / {totalPages}
              </span>
              <button
                onClick={() => goToPage(page + 1)}
                disabled={!canNext}
                className={`px-3 py-1 border transition-editorial ${canNext ? 'border-text-primary hover:bg-text-primary hover:text-bg-main' : 'border-border-subtle text-text-muted cursor-not-allowed'}`}
                style={{ borderRadius: '0px' }}
              >
                next
              </button>
            </div>
            <div className="flex items-center gap-2">
              <label className="text-text-muted text-[0.75rem]">per page</label>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(0);
                }}
                className="bg-transparent border border-border-subtle focus:border-text-primary text-text-primary font-mono text-[0.85rem] px-2 py-1 outline-none"
                style={{ borderRadius: '0px' }}
              >
                {PAGE_SIZE_OPTIONS.map((size) => (
                  <option key={size} value={size}>{size}</option>
                ))}
              </select>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}