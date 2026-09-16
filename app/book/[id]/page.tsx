'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useApp } from '../../lib/AppContext';
import { fetchGraphQL } from '../../lib/graphqlClient';
import { ROUTES } from '../../lib/constants';
import { formatPrice } from '../../lib/utils';

interface Book {
  id: string;
  title: string;
  author: string;
  price: number;
  stock: number;
  coverImage: string | null;
  description: string;
  category: { name: string };
}

interface GetBookResponse {
  book: Book;
}

export default function BookDetailPage() {
  const { id } = useParams();
  const { user, refreshSession } = useApp();
  const [book, setBook] = useState<Book | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [adding, setAdding] = useState<boolean>(false);
  const [authError, setAuthError] = useState<boolean>(false);
  const [isWishlisted, setIsWishlisted] = useState<boolean>(false);

  useEffect(() => {
    let isMounted = true;
    const fetchProductDetails = async () => {
      await Promise.resolve();
      const query = `#graphql
        query GetBookDetails($id: ID!) {
          book(id: $id) {
            id
            title
            author
            price
            stock
            coverImage
            description
            category { name }
          }
        }
      `;
      const { data } = await fetchGraphQL<GetBookResponse>(query, { id });
      if (isMounted && data?.book) {
        setBook(data.book);
      }
      setLoading(false);
    };

    fetchProductDetails();
    return () => { isMounted = false; };
  }, [id]);

  useEffect(() => {
    if (!user || !book) return;
    const query = `#graphql
      query GetWishlist {
        getWishlist {
          id
        }
      }
    `;
    fetchGraphQL<{ getWishlist: { id: string }[] }>(query).then(({ data }) => {
      if (data?.getWishlist) {
        setIsWishlisted(data.getWishlist.some((b) => b.id === book.id));
      }
    });
  }, [user, book]);

  const handleToggleWishlist = async () => {
    if (!user) {
      setAuthError(true);
      setTimeout(() => setAuthError(false), 1500);
      return;
    }
    if (!book) return;
    setIsWishlisted((prev) => !prev);
    const mutation = `#graphql
      mutation ToggleWishlist($bookId: ID!) {
        toggleWishlist(bookId: $bookId)
      }
    `;
    const { errors } = await fetchGraphQL(mutation, { bookId: book.id });
    if (errors) setIsWishlisted((prev) => !prev); // revert on failure
  };

  const handleAppendToBasket = async () => {
    // Prevent admin from adding
    if (user?.role === 'ADMIN') return;

    if (!user) {
      setAuthError(true);
      setTimeout(() => setAuthError(false), 1500);
      return;
    }
    setAdding(true);
    const mutation = `#graphql
      mutation AppendBookFromDetailView($bookId: ID!, $quantity: Int!) {
        addItemToCart(bookId: $bookId, quantity: $quantity) { id }
      }
    `;
    await fetchGraphQL(mutation, { bookId: id, quantity: 1 });
    await refreshSession();
    setTimeout(() => setAdding(false), 400);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-bg-main flex items-center justify-center font-mono text-[0.85rem] text-text-muted animate-pulse">
        loading...
      </div>
    );
  }

  if (!book) {
    return (
      <div className="min-h-screen bg-bg-main flex flex-col items-center justify-center space-y-4 font-mono">
        <p className="text-text-muted italic font-serif text-[1.1rem]">book not found.</p>
        <Link href={ROUTES.HOME} className="text-[0.85rem] text-text-primary underline hover:text-accent-cta transition-editorial">
          return to catalog
        </Link>
      </div>
    );
  }

  const isAdmin = user?.role === 'ADMIN';
  const isDisabled = book.stock <= 0 || isAdmin;

  return (
    <div className="min-h-screen bg-bg-main selection:bg-accent-cta selection:text-white">
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 md:py-12 lg:py-20">
        <div className="mb-8 md:mb-12 select-none">
          <Link href={ROUTES.HOME} className="font-mono text-[0.85rem] text-text-muted hover:text-text-primary transition-editorial">
            ← return to catalog
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-12 lg:gap-16 items-start">
          <div className="md:col-span-5 aspect-[3/4] bg-[#eae6dc] border border-border-subtle p-4 md:p-8 flex items-center justify-center relative">
            {book.coverImage ? (
              <div className="relative w-full h-full">
                <Image
                  src={book.coverImage}
                  alt={book.title}
                  fill
                  sizes="(max-width: 768px) 100vw, 40vw"
                  className="object-contain filter grayscale-[15%] mix-blend-multiply"
                  priority
                />
              </div>
            ) : (
              <div className="text-center font-mono text-text-muted text-[0.8rem]">no cover</div>
            )}
            {book.stock <= 0 && (
              <div className="absolute inset-0 bg-bg-main/80 flex items-center justify-center z-10">
                <span className="font-mono text-[0.8rem] text-accent-cta uppercase tracking-wider border border-accent-cta px-3 py-1.5">
                  out of print
                </span>
              </div>
            )}
          </div>

          <div className="md:col-span-7 space-y-6 md:space-y-8">
            <div className="space-y-3">
              <span className="font-mono text-[0.7rem] uppercase tracking-wider text-text-muted block">
                [{book.category.name.toLowerCase()}] n° {book.id.slice(0, 8)}
              </span>
              <h1 className="font-serif text-2xl sm:text-3xl md:text-4xl font-normal tracking-tight text-text-primary leading-tight">
                {book.title}
              </h1>
              <p className="font-mono text-[0.85rem] text-text-muted">
                by <span className="text-text-primary">{book.author.toLowerCase()}</span>
              </p>
            </div>

            <div className="border-t border-b border-border-subtle py-4 flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-1.25rem font-medium text-text-primary">
                {formatPrice(book.price)}
              </span>
              <span className="font-mono text-[0.75rem] text-text-muted">
                {book.stock > 0 ? `inventory count: [${book.stock}]` : 'unavailable'}
              </span>
            </div>

            <div className="space-y-4">
              <h3 className="font-mono text-[0.75rem] uppercase tracking-wider text-text-muted">
                abstract description //
              </h3>
              <p className="font-serif text-[1rem] sm:text-[1.05rem] text-text-primary leading-relaxed whitespace-pre-line antialiased">
                {book.description}
              </p>
            </div>

            <div className="pt-6 flex items-center gap-3">
              <button
                onClick={handleAppendToBasket}
                disabled={isDisabled}
                className={`flex-1 font-mono text-[0.85rem] uppercase tracking-wider py-3 sm:py-4 transition-editorial select-none border block cursor-pointer text-center ${
                  isDisabled
                    ? 'border-border-subtle text-text-muted cursor-not-allowed bg-transparent'
                    : authError
                    ? 'bg-accent-cta text-white border-accent-cta'
                    : adding
                    ? 'bg-text-primary text-bg-main border-text-primary'
                    : 'bg-text-primary text-bg-main border-text-primary hover:bg-accent-cta hover:border-accent-cta hover:text-white'
                }`}
                style={{ borderRadius: '0px' }}
              >
                {isAdmin
                  ? 'admin – no purchasing'
                  : authError
                  ? 'login required //'
                  : adding
                  ? 'adding...'
                  : 'append to collection bucket'}
              </button>

              <button
                onClick={handleToggleWishlist}
                className={`font-mono text-xl py-3 sm:py-4 px-4 sm:px-5 transition-editorial border select-none cursor-pointer ${
                  isWishlisted
                    ? 'border-accent-cta text-accent-cta'
                    : 'border-border-subtle text-text-muted hover:border-text-primary hover:text-text-primary'
                }`}
                style={{ borderRadius: '0px' }}
                aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
              >
                {isWishlisted ? '♥' : '♡'}
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}