'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useApp } from '../../lib/AppContext';
import { fetchGraphQL } from '../../lib/graphqlClient';
import Header from '../../components/Header';
import CartDrawer from '../../components/CartDrawer';

interface Book {
  id: string;
  title: string;
  author: string;
  price: number;
  stock: number;
  coverImage: string | null;
  description: string;
  category: {
    name: string;
  };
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
            category {
              name
            }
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
    return () => {
      isMounted = false;
    };
  }, [id]);

  const handleAppendToBasket = async () => {
    if (!user) {
      setAuthError(true);
      setTimeout(() => {
        setAuthError(false);
      }, 1500);
      return;
    }

    setAdding(true);
    
    // Adjusted syntax to match native flat mutation specifications
    const mutation = `#graphql
      mutation AppendBookFromDetailView($bookId: ID!, $quantity: Int!) {
        addItemToCart(bookId: $bookId, quantity: $quantity) {
          id
        }
      }
    `;

    await fetchGraphQL(mutation, {
      bookId: id,
      quantity: 1
    });

    await refreshSession();
    setTimeout(() => {
      setAdding(false);
    }, 400);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-bg-main flex items-center justify-center font-mono text-[0.85rem] text-text-muted animate-pulse">
        loading library print ledger metadata...
      </div>
    );
  }

  if (!book) {
    return (
      <div className="min-h-screen bg-bg-main flex flex-col items-center justify-center space-y-4 font-mono">
        <p className="text-text-muted italic font-serif text-[1.1rem]">requested volume registry record missing.</p>
        <Link href="/" className="text-[0.85rem] text-text-primary underline hover:text-accent-cta transition-editorial">
          return to catalog index
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-bg-main selection:bg-accent-cta selection:text-white">
      <Header />
      <CartDrawer />

      <main className="max-w-6xl mx-auto px-6 py-12 md:py-20">
        <div className="mb-12 select-none">
          <Link href="/" className="font-mono text-[0.85rem] text-text-muted hover:text-text-primary transition-editorial">
            ← return to catalog ledger
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-12 lg:gap-16 items-start">
          <div className="md:col-span-5 bg-[#eae6dc] border border-border-subtle p-8 flex items-center justify-center relative aspect-[3/4]">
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
              <div className="text-center font-mono text-text-muted text-[0.8rem]">
                no visual plates recorded
              </div>
            )}

            {book.stock <= 0 && (
              <div className="absolute inset-0 bg-bg-main/80 flex items-center justify-center z-10">
                <span className="font-mono text-[0.8rem] text-accent-cta uppercase tracking-wider border border-accent-cta px-3 py-1.5">
                  out of print status
                </span>
              </div>
            )}
          </div>

          <div className="md:col-span-7 space-y-8">
            <div className="space-y-3">
              <span className="font-mono text-[0.7rem] uppercase tracking-wider text-text-muted block">
                [{book.category.name.toLowerCase()}] n° {book.id.slice(0, 8)}
              </span>
              <h1 className="font-serif text-3xl md:text-4xl font-normal tracking-tight text-text-primary leading-tight">
                {book.title}
              </h1>
              <p className="font-mono text-[0.85rem] text-text-muted">
                by <span className="text-text-primary">{book.author.toLowerCase()}</span>
              </p>
            </div>

            <div className="border-t border-b border-border-subtle py-4 flex items-center justify-between">
              <span className="font-mono text-1.25rem font-medium text-text-primary">
                ${book.price.toFixed(2)}
              </span>
              <span className="font-mono text-[0.75rem] text-text-muted">
                {book.stock > 0 ? `inventory count: [${book.stock}]` : 'allocation expired'}
              </span>
            </div>

            <div className="space-y-4">
              <h3 className="font-mono text-[0.75rem] uppercase tracking-wider text-text-muted">
                abstract description //
              </h3>
              <p className="font-serif text-[1.05rem] text-text-primary leading-relaxed whitespace-pre-line antialiased">
                {book.description}
              </p>
            </div>

            <div className="pt-6">
              <button
                onClick={handleAppendToBasket}
                disabled={book.stock <= 0}
                className={`w-full font-mono text-[0.85rem] uppercase tracking-wider py-4 transition-editorial select-none border block cursor-pointer text-center ${
                  book.stock <= 0
                    ? 'border-border-subtle text-text-muted cursor-not-allowed bg-transparent'
                    : authError
                    ? 'bg-accent-cta text-white border-accent-cta'
                    : adding
                    ? 'bg-text-primary text-bg-main border-text-primary'
                    : 'bg-text-primary text-bg-main border-text-primary hover:bg-accent-cta hover:border-accent-cta hover:text-white'
                }`}
                style={{ borderRadius: '0px' }}
              >
                {authError 
                  ? 'login required //' 
                  : adding 
                  ? 'allocating space...' 
                  : 'append to collection bucket'}
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}