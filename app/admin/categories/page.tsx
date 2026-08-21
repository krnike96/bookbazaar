// app/admin/categories/page.tsx
'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useApp } from '../../lib/AppContext';
import { fetchGraphQL } from '../../lib/graphqlClient';
import { ROUTES } from '../../lib/constants';

// --- Types ---
interface Category {
  id: string;
  name: string;
  description: string | null;
}

// --- Queries & Mutations ---
const GET_CATEGORIES = `#graphql
  query GetAdminCategories {
    categories {
      id
      name
      description
    }
  }
`;

const CREATE_CATEGORY = `#graphql
  mutation CreateCategory($name: String!, $description: String) {
    createCategory(name: $name, description: $description) {
      id
      name
      description
    }
  }
`;

const UPDATE_CATEGORY = `#graphql
  mutation UpdateCategory($id: ID!, $name: String, $description: String) {
    updateCategory(id: $id, name: $name, description: $description) {
      id
      name
      description
    }
  }
`;

const DELETE_CATEGORY = `#graphql
  mutation DeleteCategory($id: ID!) {
    deleteCategory(id: $id) {
      id
    }
  }
`;

export default function AdminCategoriesPage() {
  const { user, loading: authLoading } = useApp();
  const router = useRouter();

  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Form state
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // --- RBAC: redirect if not admin ---
  useEffect(() => {
    if (!authLoading) {
      if (!user) {
        router.push(ROUTES.LOGIN);
      } else if (user.role !== 'ADMIN') {
        router.push(ROUTES.HOME);
      }
    }
  }, [user, authLoading, router]);

  // --- Fetch categories ---
  const fetchCategories = async () => {
    setLoading(true);
    setError(null);
    const { data, errors } = await fetchGraphQL<{ categories: Category[] }>(GET_CATEGORIES);
    if (errors) {
      setError(errors[0].message);
    } else if (data) {
      setCategories(data.categories);
    }
    setLoading(false);
  };

  useEffect(() => {
    if (user && user.role === 'ADMIN') {
      fetchCategories();
    }
  }, [user]);

  // --- Form handlers ---
  const resetForm = () => {
    setFormData({ name: '', description: '' });
    setEditingCategory(null);
    setFormError(null);
    setIsFormOpen(false);
  };

  const openCreateForm = () => {
    resetForm();
    setIsFormOpen(true);
  };

  const openEditForm = (category: Category) => {
    setEditingCategory(category);
    setFormData({
      name: category.name,
      description: category.description || '',
    });
    setFormError(null);
    setIsFormOpen(true);
  };

  const handleFormChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError(null);

    const { name, description } = formData;

    if (!name.trim()) {
      setFormError('Category name is required.');
      setSubmitting(false);
      return;
    }

    let mutation;
    let variables;
    if (editingCategory) {
      mutation = UPDATE_CATEGORY;
      variables = {
        id: editingCategory.id,
        name: name.trim(),
        description: description.trim() || null,
      };
    } else {
      mutation = CREATE_CATEGORY;
      variables = {
        name: name.trim(),
        description: description.trim() || null,
      };
    }

    const { data, errors } = await fetchGraphQL<{ createCategory: Category } | { updateCategory: Category }>(
      mutation,
      variables
    );

    if (errors) {
      setFormError(errors[0].message);
    } else if (data) {
      resetForm();
      await fetchCategories();
    } else {
      setFormError('An unknown error occurred.');
    }

    setSubmitting(false);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this category? This cannot be undone if it has books.')) {
      return;
    }

    setDeletingId(id);
    const { errors } = await fetchGraphQL(DELETE_CATEGORY, { id });
    if (errors) {
      alert(`Delete failed: ${errors[0].message}`);
    } else {
      await fetchCategories();
    }
    setDeletingId(null);
  };

  // --- Loading & auth ---
  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-bg-main flex items-center justify-center font-mono text-[0.85rem] text-text-muted animate-pulse">
        loading category ledger...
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
            href={ROUTES.HOME}
            className="font-mono text-[0.85rem] text-text-muted hover:text-text-primary transition-editorial"
          >
            ← return to catalog ledger
          </Link>
        </div>

        {/* Page header */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-12">
          <div>
            <h1 className="font-serif text-4xl md:text-5xl font-normal tracking-tight leading-[1.1]">
              admin // category management
            </h1>
            <p className="font-serif text-[1.1rem] text-text-muted mt-2 leading-relaxed">
              organize the literary taxonomy of the catalog.
            </p>
          </div>
          <button
            onClick={openCreateForm}
            className="bg-text-primary text-bg-main font-mono text-[0.85rem] uppercase tracking-wider px-6 py-3 transition-editorial hover:bg-accent-cta"
            style={{ borderRadius: '0px' }}
          >
            + add new category
          </button>
        </div>

        {/* Error display */}
        {error && (
          <div className="mb-8 p-4 border border-accent-cta bg-accent-cta/5 text-accent-cta font-mono text-[0.85rem]">
            error: {error}
          </div>
        )}

        {/* Category list */}
        {categories.length === 0 ? (
          <div className="py-16 text-center border border-dashed border-border-subtle">
            <p className="font-serif text-[1rem] text-text-muted italic">
              no categories in the taxonomy yet.
            </p>
          </div>
        ) : (
          <div className="border border-border-subtle overflow-x-auto">
            <table className="w-full text-left font-mono text-[0.85rem]">
              <thead className="bg-border-subtle text-text-muted uppercase text-[0.7rem] tracking-wider">
                <tr>
                  <th className="px-4 py-3 font-normal">id</th>
                  <th className="px-4 py-3 font-normal">name</th>
                  <th className="px-4 py-3 font-normal">description</th>
                  <th className="px-4 py-3 font-normal text-right">actions</th>
                </tr>
              </thead>
              <tbody>
                {categories.map((category, idx) => (
                  <tr
                    key={category.id}
                    className={`border-b border-border-subtle ${idx % 2 === 0 ? 'bg-bg-main' : 'bg-[#f8f6f2]'}`}
                  >
                    <td className="px-4 py-3 text-text-muted text-[0.7rem]">{category.id.slice(0, 8)}</td>
                    <td className="px-4 py-3 font-serif font-medium">{category.name}</td>
                    <td className="px-4 py-3 text-text-muted">{category.description || '—'}</td>
                    <td className="px-4 py-3 text-right space-x-3 whitespace-nowrap">
                      <button
                        onClick={() => openEditForm(category)}
                        className="text-text-primary hover:text-accent-cta transition-editorial"
                      >
                        edit
                      </button>
                      <button
                        onClick={() => handleDelete(category.id)}
                        disabled={deletingId === category.id}
                        className="text-accent-cta hover:underline transition-editorial disabled:text-text-muted"
                      >
                        {deletingId === category.id ? '...' : 'delete'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Create/Edit Form Modal */}
        {isFormOpen && (
          <>
            <div
              className="fixed inset-0 bg-text-primary/10 backdrop-blur-[1px] z-40"
              onClick={resetForm}
            />
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
              <div
                className="w-full max-w-2xl bg-bg-main border border-border-subtle p-8 max-h-[90vh] overflow-y-auto"
                style={{ borderRadius: '0px' }}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between mb-6">
                  <h2 className="font-serif text-2xl font-normal">
                    {editingCategory ? 'edit category' : 'add new category'}
                  </h2>
                  <button
                    onClick={resetForm}
                    className="font-mono text-[0.85rem] text-text-muted hover:text-text-primary transition-editorial"
                  >
                    ✕
                  </button>
                </div>

                {formError && (
                  <div className="mb-4 p-3 border border-accent-cta bg-accent-cta/5 text-accent-cta font-mono text-[0.8rem]">
                    error: {formError}
                  </div>
                )}

                <form onSubmit={handleFormSubmit} className="space-y-5">
                  <div>
                    <label className="block font-mono text-[0.75rem] text-text-muted uppercase tracking-wider mb-1">
                      name *
                    </label>
                    <input
                      type="text"
                      name="name"
                      value={formData.name}
                      onChange={handleFormChange}
                      required
                      className="w-full bg-transparent border border-border-subtle focus:border-text-primary text-text-primary px-3 py-2 transition-editorial font-serif"
                      style={{ borderRadius: '0px' }}
                    />
                  </div>

                  <div>
                    <label className="block font-mono text-[0.75rem] text-text-muted uppercase tracking-wider mb-1">
                      description (optional)
                    </label>
                    <textarea
                      name="description"
                      value={formData.description}
                      onChange={handleFormChange}
                      rows={3}
                      className="w-full bg-transparent border border-border-subtle focus:border-text-primary text-text-primary px-3 py-2 transition-editorial font-serif resize-vertical"
                      style={{ borderRadius: '0px' }}
                    />
                  </div>

                  <div className="flex gap-4 pt-4 border-t border-border-subtle">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="flex-1 bg-text-primary text-bg-main font-mono text-[0.85rem] uppercase tracking-wider py-3 transition-editorial hover:bg-accent-cta disabled:bg-text-muted"
                      style={{ borderRadius: '0px' }}
                    >
                      {submitting ? 'saving...' : editingCategory ? 'update category' : 'create category'}
                    </button>
                    <button
                      type="button"
                      onClick={resetForm}
                      className="flex-1 bg-transparent border border-text-primary text-text-primary font-mono text-[0.85rem] uppercase tracking-wider py-3 transition-editorial hover:bg-border-subtle"
                      style={{ borderRadius: '0px' }}
                    >
                      cancel
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}