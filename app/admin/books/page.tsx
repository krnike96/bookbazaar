// app/admin/books/page.tsx
'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useApp } from '../../lib/AppContext';
import { fetchGraphQL } from '../../lib/graphqlClient';

// --- Types ---
interface Category {
  id: string;
  name: string;
}

interface Book {
  id: string;
  title: string;
  author: string;
  description: string;
  price: number;
  stock: number;
  coverImage: string | null;
  category: Category;
}

// --- Queries & Mutations ---
const GET_BOOKS_QUERY = `#graphql
  query GetAdminBooks {
    books {
      id
      title
      author
      description
      price
      stock
      coverImage
      category {
        id
        name
      }
    }
  }
`;

const GET_CATEGORIES_QUERY = `#graphql
  query GetAdminCategories {
    categories {
      id
      name
    }
  }
`;

const CREATE_BOOK_MUTATION = `#graphql
  mutation CreateBook($input: BookCreateInput!) {
    createBook(input: $input) {
      id
      title
      author
      description
      price
      stock
      coverImage
      category {
        id
        name
      }
    }
  }
`;

const UPDATE_BOOK_MUTATION = `#graphql
  mutation UpdateBook($id: ID!, $input: BookUpdateInput!) {
    updateBook(id: $id, input: $input) {
      id
      title
      author
      description
      price
      stock
      coverImage
      category {
        id
        name
      }
    }
  }
`;

const DELETE_BOOK_MUTATION = `#graphql
  mutation DeleteBook($id: ID!) {
    deleteBook(id: $id) {
      id
    }
  }
`;

export default function AdminBooksPage() {
  const { user, loading: authLoading } = useApp();
  const router = useRouter();

  // State for books and categories
  const [books, setBooks] = useState<Book[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Form state (for create/edit)
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingBook, setEditingBook] = useState<Book | null>(null);
  const [formData, setFormData] = useState({
    title: '',
    author: '',
    description: '',
    price: '',
    stock: '',
    coverImage: '',
    categoryId: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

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

  // --- Data fetching ---
  const fetchAllData = async () => {
    setLoading(true);
    setError(null);

    const [booksRes, catsRes] = await Promise.all([
      fetchGraphQL<{ books: Book[] }>(GET_BOOKS_QUERY),
      fetchGraphQL<{ categories: Category[] }>(GET_CATEGORIES_QUERY),
    ]);

    if (booksRes.errors) {
      setError(booksRes.errors[0].message);
    } else if (booksRes.data) {
      setBooks(booksRes.data.books);
    }

    if (catsRes.errors) {
      setError(catsRes.errors[0].message);
    } else if (catsRes.data) {
      setCategories(catsRes.data.categories);
    }

    setLoading(false);
  };

  useEffect(() => {
    fetchAllData();
  }, []);

  // --- Form handlers ---
  const resetForm = () => {
    setFormData({
      title: '',
      author: '',
      description: '',
      price: '',
      stock: '',
      coverImage: '',
      categoryId: '',
    });
    setEditingBook(null);
    setFormError(null);
    setIsFormOpen(false);
  };

  const openCreateForm = () => {
    resetForm();
    setIsFormOpen(true);
  };

  const openEditForm = (book: Book) => {
    setEditingBook(book);
    setFormData({
      title: book.title,
      author: book.author,
      description: book.description,
      price: book.price.toString(),
      stock: book.stock.toString(),
      coverImage: book.coverImage || '',
      categoryId: book.category.id,
    });
    setFormError(null);
    setIsFormOpen(true);
  };

  const handleFormChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError(null);

    const { title, author, description, price, stock, coverImage, categoryId } = formData;

    // Validate
    if (!title || !author || !description || !price || !stock || !categoryId) {
      setFormError('All fields except cover image are required.');
      setSubmitting(false);
      return;
    }

    const priceNum = parseFloat(price);
    const stockNum = parseInt(stock, 10);
    if (isNaN(priceNum) || priceNum < 0) {
      setFormError('Price must be a valid non-negative number.');
      setSubmitting(false);
      return;
    }
    if (isNaN(stockNum) || stockNum < 0) {
      setFormError('Stock must be a valid non-negative integer.');
      setSubmitting(false);
      return;
    }

    const input = {
      title,
      author,
      description,
      price: priceNum,
      stock: stockNum,
      coverImage: coverImage || null,
      categoryId,
    };

    let mutation;
    let variables;
    if (editingBook) {
      mutation = UPDATE_BOOK_MUTATION;
      variables = { id: editingBook.id, input };
    } else {
      mutation = CREATE_BOOK_MUTATION;
      variables = { input };
    }

    const { data, errors } = await fetchGraphQL<{ createBook: Book } | { updateBook: Book }>(
      mutation,
      variables
    );

    if (errors) {
      setFormError(errors[0].message);
    } else if (data) {
      // Success: close form and refresh list
      resetForm();
      await fetchAllData();
    } else {
      setFormError('An unknown error occurred.');
    }

    setSubmitting(false);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this book? This action cannot be undone.')) {
      return;
    }

    const { errors } = await fetchGraphQL(DELETE_BOOK_MUTATION, { id });
    if (errors) {
      alert(`Delete failed: ${errors[0].message}`);
    } else {
      await fetchAllData();
    }
  };

  // --- Loading & auth ---
  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-bg-main flex items-center justify-center font-mono text-[0.85rem] text-text-muted animate-pulse">
        loading inventory ledger...
      </div>
    );
  }

  if (!user || user.role !== 'ADMIN') {
    return null; // Will redirect via useEffect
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
              admin // book inventory
            </h1>
            <p className="font-serif text-[1.1rem] text-text-muted mt-2 leading-relaxed">
              manage the catalog of literary works.
            </p>
          </div>
          <button
            onClick={openCreateForm}
            className="bg-text-primary text-bg-main font-mono text-[0.85rem] uppercase tracking-wider px-6 py-3 transition-editorial hover:bg-accent-cta"
            style={{ borderRadius: '0px' }}
          >
            + add new title
          </button>
        </div>

        {/* Error display */}
        {error && (
          <div className="mb-8 p-4 border border-accent-cta bg-accent-cta/5 text-accent-cta font-mono text-[0.85rem]">
            error: {error}
          </div>
        )}

        {/* Book list */}
        {books.length === 0 ? (
          <div className="py-16 text-center border border-dashed border-border-subtle">
            <p className="font-serif text-[1rem] text-text-muted italic">
              no books in the catalog yet.
            </p>
          </div>
        ) : (
          <div className="border border-border-subtle overflow-x-auto">
            <table className="w-full text-left font-mono text-[0.85rem]">
              <thead className="bg-border-subtle text-text-muted uppercase text-[0.7rem] tracking-wider">
                <tr>
                  <th className="px-4 py-3 font-normal">id</th>
                  <th className="px-4 py-3 font-normal">title</th>
                  <th className="px-4 py-3 font-normal">author</th>
                  <th className="px-4 py-3 font-normal">price</th>
                  <th className="px-4 py-3 font-normal">stock</th>
                  <th className="px-4 py-3 font-normal">category</th>
                  <th className="px-4 py-3 font-normal text-right">actions</th>
                </tr>
              </thead>
              <tbody>
                {books.map((book, idx) => (
                  <tr
                    key={book.id}
                    className={`border-b border-border-subtle ${idx % 2 === 0 ? 'bg-bg-main' : 'bg-[#f8f6f2]'}`}
                  >
                    <td className="px-4 py-3 text-text-muted text-[0.7rem]">{book.id.slice(0, 8)}</td>
                    <td className="px-4 py-3 font-serif font-medium">{book.title}</td>
                    <td className="px-4 py-3 text-text-muted">{book.author.toLowerCase()}</td>
                    <td className="px-4 py-3">${book.price.toFixed(2)}</td>
                    <td className="px-4 py-3">{book.stock}</td>
                    <td className="px-4 py-3 text-text-muted text-[0.7rem] uppercase">
                      {book.category.name.toLowerCase()}
                    </td>
                    <td className="px-4 py-3 text-right space-x-3 whitespace-nowrap">
                      <button
                        onClick={() => openEditForm(book)}
                        className="text-text-primary hover:text-accent-cta transition-editorial"
                      >
                        edit
                      </button>
                      <button
                        onClick={() => handleDelete(book.id)}
                        className="text-accent-cta hover:underline transition-editorial"
                      >
                        delete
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
                    {editingBook ? 'edit book entry' : 'add new book to catalog'}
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
                      title *
                    </label>
                    <input
                      type="text"
                      name="title"
                      value={formData.title}
                      onChange={handleFormChange}
                      required
                      className="w-full bg-transparent border border-border-subtle focus:border-text-primary text-text-primary px-3 py-2 transition-editorial font-serif"
                      style={{ borderRadius: '0px' }}
                    />
                  </div>

                  <div>
                    <label className="block font-mono text-[0.75rem] text-text-muted uppercase tracking-wider mb-1">
                      author *
                    </label>
                    <input
                      type="text"
                      name="author"
                      value={formData.author}
                      onChange={handleFormChange}
                      required
                      className="w-full bg-transparent border border-border-subtle focus:border-text-primary text-text-primary px-3 py-2 transition-editorial font-serif"
                      style={{ borderRadius: '0px' }}
                    />
                  </div>

                  <div>
                    <label className="block font-mono text-[0.75rem] text-text-muted uppercase tracking-wider mb-1">
                      description *
                    </label>
                    <textarea
                      name="description"
                      value={formData.description}
                      onChange={handleFormChange}
                      required
                      rows={4}
                      className="w-full bg-transparent border border-border-subtle focus:border-text-primary text-text-primary px-3 py-2 transition-editorial font-serif resize-vertical"
                      style={{ borderRadius: '0px' }}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block font-mono text-[0.75rem] text-text-muted uppercase tracking-wider mb-1">
                        price (usd) *
                      </label>
                      <input
                        type="number"
                        name="price"
                        value={formData.price}
                        onChange={handleFormChange}
                        required
                        min="0"
                        step="0.01"
                        className="w-full bg-transparent border border-border-subtle focus:border-text-primary text-text-primary px-3 py-2 transition-editorial font-mono"
                        style={{ borderRadius: '0px' }}
                      />
                    </div>
                    <div>
                      <label className="block font-mono text-[0.75rem] text-text-muted uppercase tracking-wider mb-1">
                        stock *
                      </label>
                      <input
                        type="number"
                        name="stock"
                        value={formData.stock}
                        onChange={handleFormChange}
                        required
                        min="0"
                        step="1"
                        className="w-full bg-transparent border border-border-subtle focus:border-text-primary text-text-primary px-3 py-2 transition-editorial font-mono"
                        style={{ borderRadius: '0px' }}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-mono text-[0.75rem] text-text-muted uppercase tracking-wider mb-1">
                      cover image url
                    </label>
                    <input
                      type="url"
                      name="coverImage"
                      value={formData.coverImage}
                      onChange={handleFormChange}
                      placeholder="https://example.com/cover.jpg"
                      className="w-full bg-transparent border border-border-subtle focus:border-text-primary text-text-primary px-3 py-2 transition-editorial font-mono"
                      style={{ borderRadius: '0px' }}
                    />
                  </div>

                  <div>
                    <label className="block font-mono text-[0.75rem] text-text-muted uppercase tracking-wider mb-1">
                      category *
                    </label>
                    <select
                      name="categoryId"
                      value={formData.categoryId}
                      onChange={handleFormChange}
                      required
                      className="w-full bg-transparent border border-border-subtle focus:border-text-primary text-text-primary px-3 py-2 transition-editorial font-mono"
                      style={{ borderRadius: '0px' }}
                    >
                      <option value="">select a category</option>
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name.toLowerCase()}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex gap-4 pt-4 border-t border-border-subtle">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="flex-1 bg-text-primary text-bg-main font-mono text-[0.85rem] uppercase tracking-wider py-3 transition-editorial hover:bg-accent-cta disabled:bg-text-muted"
                      style={{ borderRadius: '0px' }}
                    >
                      {submitting ? 'saving...' : editingBook ? 'update book' : 'create book'}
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