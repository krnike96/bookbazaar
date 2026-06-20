// app/admin/users/page.tsx
'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useApp } from '../../lib/AppContext';
import { fetchGraphQL } from '../../lib/graphqlClient';

// --- Types ---
interface User {
  id: string;
  name: string;
  email: string;
  role: 'USER' | 'ADMIN';
  phone: string | null;
  createdAt: string;
  updatedAt: string;
  _count: {
    orders: number;
    addresses: number;
  };
}

interface AdminUsersResponse {
  adminUsers: {
    items: User[];
    totalCount: number;
  };
}

// --- Queries & Mutations ---
const GET_ADMIN_USERS = `#graphql
  query GetAdminUsers(
    $skip: Int
    $take: Int
    $sortField: String
    $sortOrder: SortOrder
  ) {
    adminUsers(
      skip: $skip
      take: $take
      sortField: $sortField
      sortOrder: $sortOrder
    ) {
      items {
        id
        name
        email
        role
        phone
        createdAt
        updatedAt
        _count {
          orders
          addresses
        }
      }
      totalCount
    }
  }
`;

const UPDATE_USER_ROLE = `#graphql
  mutation UpdateUserRole($id: ID!, $role: Role!) {
    updateUserRole(id: $id, role: $role) {
      id
      name
      email
      role
      phone
      createdAt
      updatedAt
    }
  }
`;

const DELETE_USER = `#graphql
  mutation DeleteUser($id: ID!) {
    deleteUser(id: $id) {
      id
      name
      email
      role
    }
  }
`;

const DEFAULT_PAGE_SIZE = 10;

export default function AdminUsersPage() {
  const { user, loading: authLoading } = useApp();
  const router = useRouter();

  const [users, setUsers] = useState<User[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [sortField, setSortField] = useState<string>('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // --- RBAC: redirect if not admin ---
  useEffect(() => {
    if (!authLoading) {
      if (!user) {
        router.push('/login');
      } else if (user.role !== 'ADMIN') {
        router.push('/');
      }
    }
  }, [user, authLoading, router]);

  // --- Fetch users ---
  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    const variables = {
      skip: page * pageSize,
      take: pageSize,
      sortField,
      sortOrder: sortOrder.toUpperCase(), // convert to uppercase for GraphQL enum
    };

    const { data, errors } = await fetchGraphQL<AdminUsersResponse>(GET_ADMIN_USERS, variables);
    if (errors) {
      setError(errors[0].message);
    } else if (data) {
      setUsers(data.adminUsers.items);
      setTotalCount(data.adminUsers.totalCount);
    }
    setLoading(false);
  }, [page, pageSize, sortField, sortOrder]);

  useEffect(() => {
    if (user && user.role === 'ADMIN') {
      fetchUsers();
    }
  }, [user, fetchUsers]);

  // --- Handle role update ---
  const handleRoleUpdate = async (userId: string, newRole: 'USER' | 'ADMIN') => {
    if (userId === user?.id) {
      setActionError('You cannot change your own role.');
      setTimeout(() => setActionError(null), 3000);
      return;
    }

    setUpdatingId(userId);
    setActionError(null);
    const { errors } = await fetchGraphQL(UPDATE_USER_ROLE, { id: userId, role: newRole });
    if (errors) {
      setActionError(errors[0].message);
      setTimeout(() => setActionError(null), 3000);
    } else {
      await fetchUsers();
    }
    setUpdatingId(null);
  };

  // --- Handle delete ---
  const handleDelete = async (userId: string) => {
    if (userId === user?.id) {
      setActionError('You cannot delete your own account.');
      setTimeout(() => setActionError(null), 3000);
      return;
    }

    const userName = users.find(u => u.id === userId)?.name || 'User';
    if (!confirm(`Are you sure you want to delete user "${userName}"? This will remove all their orders, addresses, and cart data. This action cannot be undone.`)) {
      return;
    }

    setDeletingId(userId);
    setActionError(null);
    const { errors } = await fetchGraphQL(DELETE_USER, { id: userId });
    if (errors) {
      setActionError(errors[0].message);
      setTimeout(() => setActionError(null), 3000);
    } else {
      await fetchUsers();
    }
    setDeletingId(null);
  };

  // --- Pagination controls ---
  const totalPages = Math.ceil(totalCount / pageSize);
  const canPrevious = page > 0;
  const canNext = page < totalPages - 1;

  const goToPage = (newPage: number) => {
    if (newPage >= 0 && newPage < totalPages) {
      setPage(newPage);
    }
  };

  // --- Sorting handler ---
  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
    setPage(0);
  };

  // --- Loading & auth ---
  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-bg-main flex items-center justify-center font-mono text-[0.85rem] text-text-muted animate-pulse">
        loading user directory...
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
              admin // user management
            </h1>
            <p className="font-serif text-[1.1rem] text-text-muted mt-2 leading-relaxed">
              oversee and manage registered users.
            </p>
          </div>
          <div className="text-right text-[0.75rem] text-text-muted font-mono">
            total users: {totalCount}
          </div>
        </div>

        {/* Error display */}
        {error && (
          <div className="mb-8 p-4 border border-accent-cta bg-accent-cta/5 text-accent-cta font-mono text-[0.85rem]">
            error: {error}
          </div>
        )}
        {actionError && (
          <div className="mb-8 p-4 border border-accent-cta bg-accent-cta/5 text-accent-cta font-mono text-[0.85rem]">
            {actionError}
          </div>
        )}

        {/* Users table */}
        {users.length === 0 ? (
          <div className="py-16 text-center border border-dashed border-border-subtle">
            <p className="font-serif text-[1rem] text-text-muted italic">
              no users found.
            </p>
          </div>
        ) : (
          <div className="border border-border-subtle overflow-x-auto">
            <table className="w-full text-left font-mono text-[0.85rem]">
              <thead className="bg-border-subtle text-text-muted uppercase text-[0.7rem] tracking-wider">
                <tr>
                  <th className="px-4 py-3 font-normal">id</th>
                  <th
                    className="px-4 py-3 font-normal cursor-pointer hover:text-text-primary"
                    onClick={() => handleSort('name')}
                  >
                    name {sortField === 'name' && (sortOrder === 'asc' ? '↑' : '↓')}
                  </th>
                  <th
                    className="px-4 py-3 font-normal cursor-pointer hover:text-text-primary"
                    onClick={() => handleSort('email')}
                  >
                    email {sortField === 'email' && (sortOrder === 'asc' ? '↑' : '↓')}
                  </th>
                  <th
                    className="px-4 py-3 font-normal cursor-pointer hover:text-text-primary"
                    onClick={() => handleSort('role')}
                  >
                    role {sortField === 'role' && (sortOrder === 'asc' ? '↑' : '↓')}
                  </th>
                  <th className="px-4 py-3 font-normal">phone</th>
                  <th className="px-4 py-3 font-normal">orders</th>
                  <th
                    className="px-4 py-3 font-normal cursor-pointer hover:text-text-primary"
                    onClick={() => handleSort('createdAt')}
                  >
                    joined {sortField === 'createdAt' && (sortOrder === 'asc' ? '↑' : '↓')}
                  </th>
                  <th className="px-4 py-3 font-normal text-right">actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((usr, idx) => {
                  const isSelf = usr.id === user?.id;
                  const isUpdating = updatingId === usr.id;
                  const isDeleting = deletingId === usr.id;
                  const isLastAdmin = usr.role === 'ADMIN' && users.filter(u => u.role === 'ADMIN').length === 1;

                  return (
                    <tr
                      key={usr.id}
                      className={`border-b border-border-subtle ${idx % 2 === 0 ? 'bg-bg-main' : 'bg-[#f8f6f2]'}`}
                    >
                      <td className="px-4 py-3 text-text-muted text-[0.7rem]">{usr.id.slice(0, 8)}</td>
                      <td className="px-4 py-3 font-serif font-medium">
                        {usr.name}
                        {isSelf && <span className="ml-2 text-[0.6rem] text-text-muted uppercase">(you)</span>}
                      </td>
                      <td className="px-4 py-3 text-text-muted">{usr.email}</td>
                      <td className="px-4 py-3">
                        <span className={`text-[0.7rem] uppercase tracking-wider px-2 py-0.5 border ${
                          usr.role === 'ADMIN' ? 'border-accent-cta text-accent-cta' : 'border-border-subtle text-text-muted'
                        }`}>
                          {usr.role.toLowerCase()}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-text-muted text-[0.75rem]">{usr.phone || '—'}</td>
                      <td className="px-4 py-3 text-text-muted">{usr._count.orders}</td>
                      <td className="px-4 py-3 text-text-muted text-[0.75rem]">
                        {new Date(usr.createdAt).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <select
                            value={usr.role}
                            onChange={(e) => handleRoleUpdate(usr.id, e.target.value as 'USER' | 'ADMIN')}
                            disabled={isUpdating || isSelf || isLastAdmin}
                            className="bg-transparent border border-border-subtle focus:border-text-primary text-text-primary font-mono text-[0.75rem] px-2 py-1 outline-none disabled:opacity-50 disabled:cursor-not-allowed"
                            style={{ borderRadius: '0px' }}
                          >
                            <option value="USER">user</option>
                            <option value="ADMIN">admin</option>
                          </select>

                          <button
                            onClick={() => handleDelete(usr.id)}
                            disabled={isDeleting || isSelf || isLastAdmin}
                            className={`text-accent-cta hover:underline transition-editorial disabled:text-text-muted disabled:cursor-not-allowed ${
                              isDeleting ? 'animate-pulse' : ''
                            }`}
                          >
                            {isDeleting ? '...' : 'delete'}
                          </button>
                        </div>
                        {(isSelf || isLastAdmin) && (
                          <span className="text-[0.6rem] text-text-muted block mt-1">
                            {isSelf ? 'cannot modify self' : 'last admin'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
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
                <option value={5}>5</option>
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
              </select>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}