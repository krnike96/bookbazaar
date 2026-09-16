'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useApp } from '../lib/AppContext';
import { fetchGraphQL } from '../lib/graphqlClient';
import { formatPrice } from '../lib/utils';
import { ROUTES } from '../lib/constants';

interface Category {
  id: string;
  name: string;
}

interface Book {
  id: string;
  title: string;
  author: string;
  price: number;
  stock: number;
  coverImage: string | null;
  category: Category;
}

interface CategoriesQueryResponse {
  categories: Category[];
}

interface BooksQueryResponse {
  books: Book[];
}

type SortOption = 'CREATED_DESC' | 'PRICE_ASC' | 'PRICE_DESC';

const PAGE_SIZE = 12;

export default function BookGrid() {
  const { user, searchFilter, activeCategoryId, setActiveCategoryId, refreshSession } = useApp();
  const [categories, setCategories] = useState<Category[]>([]);
  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [hasMore, setHasMore] = useState<boolean>(true);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [addingBookId, setAddingBookId] = useState<string | null>(null);
  const [authErrorBookId, setAuthErrorBookId] = useState<string | null>(null);
  const [sort, setSort] = useState<SortOption>('CREATED_DESC');
  const [wishlistedIds, setWishlistedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!user) {
      setWishlistedIds(new Set());
      return;
    }
    const query = `#graphql
      query GetWishlist {
        getWishlist {
          id
        }
      }
    `;
    fetchGraphQL<{ getWishlist: { id: string }[] }>(query).then(({ data }) => {
      if (data?.getWishlist) {
        setWishlistedIds(new Set(data.getWishlist.map((b) => b.id)));
      }
    });
  }, [user]);

  const handleToggleWishlist = async (bookId: string) => {
    if (!user) {
      setAuthErrorBookId(bookId);
      setTimeout(() => {
        setAuthErrorBookId((current) => (current === bookId ? null : current));
      }, 1500);
      return;
    }
    setWishlistedIds((prev) => {
      const next = new Set(prev);
      next.has(bookId) ? next.delete(bookId) : next.add(bookId);
      return next;
    });
    const mutation = `#graphql
      mutation ToggleWishlist($bookId: ID!) {
        toggleWishlist(bookId: $bookId)
      }
    `;
    const { data, errors } = await fetchGraphQL<{ toggleWishlist: boolean }>(mutation, { bookId });
    if (errors || data?.toggleWishlist === undefined) {
      // Revert the optimistic update on failure
      setWishlistedIds((prev) => {
        const next = new Set(prev);
        next.has(bookId) ? next.delete(bookId) : next.add(bookId);
        return next;
      });
    }
  };

  const fetchCatalogBooks = useCallback(async () => {
    setLoading(true);
    const query = `#graphql
      query GetFilteredCatalog($filters: BookFiltersInput, $skip: Int, $take: Int) {
        books(filters: $filters, skip: $skip, take: $take) {
          id
          title
          author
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

    const variables = {
      filters: {
        ...(activeCategoryId ? { categoryId: activeCategoryId } : {}),
        ...(searchFilter ? { search: searchFilter } : {}),
        sort,
      },
      skip: 0,
      take: PAGE_SIZE,
    };

    const { data } = await fetchGraphQL<BooksQueryResponse>(query, variables);
    if (data?.books) {
      setBooks(data.books);
      setHasMore(data.books.length === PAGE_SIZE);
    }
    setLoading(false);
  }, [activeCategoryId, searchFilter, sort]);

  const loadMoreBooks = useCallback(async () => {
    setLoadingMore(true);
    const query = `#graphql
      query GetFilteredCatalog($filters: BookFiltersInput, $skip: Int, $take: Int) {
        books(filters: $filters, skip: $skip, take: $take) {
          id
          title
          author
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

    const variables = {
      filters: {
        ...(activeCategoryId ? { categoryId: activeCategoryId } : {}),
        ...(searchFilter ? { search: searchFilter } : {}),
        sort,
      },
      skip: books.length,
      take: PAGE_SIZE,
    };

    const { data } = await fetchGraphQL<BooksQueryResponse>(query, variables);
    if (data?.books) {
      setBooks((prev) => [...prev, ...data.books]);
      setHasMore(data.books.length === PAGE_SIZE);
    }
    setLoadingMore(false);
  }, [activeCategoryId, searchFilter, sort, books.length]);

  useEffect(() => {
    let isMounted = true;
    const fetchFilterCriteria = async () => {
      await Promise.resolve();
      const query = `#graphql
        query GetFilterCriteria {
          categories {
            id
            name
          }
        }
      `;
      const { data } = await fetchGraphQL<CategoriesQueryResponse>(query);
      if (isMounted && data?.categories) {
        setCategories(data.categories);
      }
    };

    fetchFilterCriteria();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;
    const triggerFetch = async () => {
      await Promise.resolve();
      if (isMounted) {
        await fetchCatalogBooks();
      }
    };

    triggerFetch();
    return () => {
      isMounted = false;
    };
  }, [fetchCatalogBooks]);

  const handleAddToCart = async (bookId: string) => {
    // Prevent admin from adding to cart
    if (user?.role === 'ADMIN') {
      return; // silently ignore, but button is disabled anyway
    }

    if (!user) {
      setAuthErrorBookId(bookId);
      setTimeout(() => {
        setAuthErrorBookId((current) => (current === bookId ? null : current));
      }, 1500);
      return;
    }

    setAddingBookId(bookId);

    const mutation = `#graphql
      mutation AppendBookToSessionBasket($bookId: ID!, $quantity: Int!) {
        addItemToCart(bookId: $bookId, quantity: $quantity) {
          id
        }
      }
    `;

    await fetchGraphQL(mutation, { bookId, quantity: 1 });
    await refreshSession();

    setTimeout(() => {
      setAddingBookId(null);
    }, 400);
  };

  return (
    <section className="w-full space-y-6 sm:space-y-8 md:space-y-12">
      {/* Filter Bar */}
      <div className="w-full border-b border-border-subtle pb-3 flex flex-wrap items-center gap-2 select-none no-scrollbar">
        {/* Category buttons (hidden on small screens) */}
        <div className="hidden sm:flex items-center space-x-2 sm:space-x-4 overflow-x-auto no-scrollbar pb-1 flex-1">
          <button
            onClick={() => setActiveCategoryId('')}
            className={`font-mono text-[0.7rem] sm:text-[0.8rem] px-2 sm:px-3 py-1 border transition-editorial cursor-pointer whitespace-nowrap ${
              activeCategoryId === ''
                ? 'bg-text-primary text-bg-main border-text-primary'
                : 'border-transparent text-text-muted hover:text-text-primary'
            }`}
            style={{ borderRadius: '0px' }}
          >
            all literature //
          </button>

          {categories.map((category) => (
            <button
              key={category.id}
              onClick={() => setActiveCategoryId(category.id)}
              className={`font-mono text-[0.7rem] sm:text-[0.8rem] px-2 sm:px-3 py-1 border transition-editorial cursor-pointer whitespace-nowrap ${
                activeCategoryId === category.id
                  ? 'bg-text-primary text-bg-main border-text-primary'
                  : 'border-transparent text-text-muted hover:text-text-primary'
              }`}
              style={{ borderRadius: '0px' }}
            >
              {category.name.toLowerCase()}
            </button>
          ))}
        </div>

        {/* Mobile filter controls (category + sort) */}
        <div className="flex sm:hidden flex-wrap items-center gap-2 w-full">
          {/* Category dropdown */}
          <div className="flex items-center gap-1">
            <label className="font-mono text-[0.6rem] text-text-muted">category</label>
            <select
              value={activeCategoryId}
              onChange={(e) => setActiveCategoryId(e.target.value)}
              className="bg-transparent border border-border-subtle focus:border-text-primary text-text-primary font-mono text-[0.7rem] px-1.5 py-1 outline-none cursor-pointer max-w-[120px]"
              style={{ borderRadius: '0px' }}
            >
              <option value="">all</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name.toLowerCase()}
                </option>
              ))}
            </select>
          </div>

          {/* Sort dropdown */}
          <div className="flex items-center gap-1 ml-auto">
            <label className="font-mono text-[0.6rem] text-text-muted">sort</label>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as SortOption)}
              className="bg-transparent border border-border-subtle focus:border-text-primary text-text-primary font-mono text-[0.7rem] px-1.5 py-1 outline-none cursor-pointer max-w-[120px]"
              style={{ borderRadius: '0px' }}
            >
              <option value="CREATED_DESC">newest</option>
              <option value="PRICE_ASC">price ↑</option>
              <option value="PRICE_DESC">price ↓</option>
            </select>
          </div>
        </div>

        {/* Sort dropdown for larger screens */}
        <div className="hidden sm:flex items-center gap-2 ml-auto">
          <label className="font-mono text-[0.65rem] sm:text-[0.75rem] text-text-muted">sort by</label>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortOption)}
            className="bg-transparent border border-border-subtle focus:border-text-primary text-text-primary font-mono text-[0.7rem] sm:text-[0.8rem] px-1.5 sm:px-2 py-1 outline-none cursor-pointer"
            style={{ borderRadius: '0px' }}
          >
            <option value="CREATED_DESC">newest</option>
            <option value="PRICE_ASC">price low → high</option>
            <option value="PRICE_DESC">price high → low</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="w-full py-16 sm:py-24 text-center">
          <p className="font-mono text-[0.85rem] text-text-muted animate-pulse">
            streaming inventory ledgers...
          </p>
        </div>
      ) : books.length === 0 ? (
        <div className="w-full py-16 sm:py-24 text-center border border-dashed border-border-subtle">
          <p className="font-serif text-[1rem] text-text-muted italic">
            no books match your filter.
          </p>
        </div>
      ) : (
        <div>
          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-8 sm:gap-x-6 sm:gap-y-12 lg:gap-x-8 lg:gap-y-16">
            {books.map((book) => (
              <div key={book.id} className="flex flex-col justify-between space-y-3 sm:space-y-4 border border-transparent">
                <Link href={ROUTES.BOOK(book.id)} className="group flex flex-col space-y-3 sm:space-y-4 block cursor-pointer">
                  <div className="w-full aspect-[3/4] bg-[#eae6dc] border border-border-subtle flex items-center justify-center p-3 sm:p-6 transition-editorial group-hover:border-text-muted relative">
                    <button
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        handleToggleWishlist(book.id);
                      }}
                      className={`absolute top-2 right-2 z-10 text-lg transition-editorial ${
                        wishlistedIds.has(book.id) ? 'text-accent-cta' : 'text-text-muted hover:text-text-primary'
                      }`}
                      aria-label={wishlistedIds.has(book.id) ? 'Remove from wishlist' : 'Add to wishlist'}
                    >
                      {wishlistedIds.has(book.id) ? '♥' : '♡'}
                    </button>
                    {book.coverImage ? (
                      <div className="relative w-full h-full">
                        <Image
                          src={book.coverImage}
                          alt={book.title}
                          fill
                          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                          className="object-contain filter grayscale-[20%] mix-blend-multiply transition-transform duration-300 group-hover:scale-[1.02]"
                          priority={false}
                        />
                      </div>
                    ) : (
                      <div className="text-center p-2">
                        <span className="font-serif italic text-[0.75rem] sm:text-[0.85rem] text-text-muted block">print volume</span>
                        <span className="font-mono text-[0.6rem] sm:text-[0.7rem] text-text-muted uppercase block mt-1">N° {book.id.slice(0, 4)}</span>
                      </div>
                    )}
                    {book.stock <= 0 && (
                      <div className="absolute inset-0 bg-bg-main/80 flex items-center justify-center p-2 z-10">
                        <span className="font-mono text-[0.65rem] sm:text-[0.75rem] text-accent-cta uppercase tracking-wider border border-accent-cta px-1.5 sm:px-2 py-0.5">
                          out of print
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="space-y-0.5 sm:space-y-1">
                    <h3 className="font-serif text-[0.9rem] sm:text-[1.1rem] font-medium leading-tight text-text-primary group-hover:text-accent-cta transition-editorial line-clamp-2">
                      {book.title}
                    </h3>
                    <p className="font-mono text-[0.65rem] sm:text-[0.75rem] text-text-muted">
                      by {book.author.toLowerCase()}
                    </p>
                    <p className="font-mono text-[0.6rem] sm:text-[0.7rem] text-text-muted tracking-tight uppercase pt-0.5">
                      [{book.category.name.toLowerCase()}]
                    </p>
                  </div>
                </Link>

                <div className="pt-2 flex items-center justify-between border-t border-border-subtle mt-auto">
                  <span className="font-mono text-[0.85rem] sm:text-[0.95rem] font-medium text-text-primary price">
                    {formatPrice(book.price)}
                  </span>

                  <button
                    onClick={() => handleAddToCart(book.id)}
                    disabled={
                      book.stock <= 0 ||
                      user?.role === 'ADMIN' // Admin cannot add to cart
                    }
                    className={`font-mono text-[0.6rem] sm:text-[0.75rem] uppercase tracking-wider py-1 px-2 sm:py-1.5 sm:px-3 transition-editorial cursor-pointer select-none border z-20 ${
                      book.stock <= 0 || user?.role === 'ADMIN'
                        ? 'border-border-subtle text-text-muted cursor-not-allowed'
                        : authErrorBookId === book.id
                        ? 'bg-accent-cta text-white border-accent-cta text-[0.6rem] sm:text-[0.65rem]'
                        : addingBookId === book.id
                        ? 'bg-text-primary text-bg-main border-text-primary'
                        : 'border-text-primary text-text-primary hover:bg-accent-cta hover:text-white hover:border-accent-cta'
                    }`}
                    style={{ borderRadius: '0px' }}
                  >
                    {user?.role === 'ADMIN'
                      ? 'admin'
                      : authErrorBookId === book.id
                      ? 'login //'
                      : addingBookId === book.id
                      ? 'adding...'
                      : 'add'}
                  </button>
                </div>
              </div>
            ))}
          </div>

          {hasMore && books.length > 0 && (
            <div className="flex justify-center mt-12">
              <button
                onClick={loadMoreBooks}
                disabled={loadingMore}
                className="font-mono text-[0.85rem] uppercase tracking-wider border border-text-primary text-text-primary px-6 py-3 hover:bg-border-subtle transition-editorial cursor-pointer disabled:opacity-50"
                style={{ borderRadius: '0px' }}
              >
                {loadingMore ? 'loading...' : 'load more books'}
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}