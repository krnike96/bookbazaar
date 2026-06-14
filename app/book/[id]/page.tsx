'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useApp } from '../../lib/AppContext';
import { fetchGraphQL } from '../../lib/graphqlClient';
import Header from '../../components/Header';
import CartDrawer from '../../components/CartDrawer';

interface BookDetails {
  id: string;
  title: string;
  author: string;
  price: number;
  description: string | null;
  stock: number;
  coverImage: string | null;
  category: {
    id: string;
    name: string;
  };
}

interface SingleBookQueryResponse {
  book: BookDetails | null;
}

interface PageProps {
  params: Promise<{ id: string }>;
}

export default function BookDetailPage({ params }: PageProps) {
  const unpackedParams = React.use(params);
  const { refreshSession } = useApp();
  const router = useRouter();

  const [book, setBook] = useState<BookDetails | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [adding, setAdding] = useState<boolean>(false);

  // Memoize single record collection sequence
  const fetchSingleBook = useCallback(async () => {
    setLoading(true);
    const query = `#graphql
      query GetBookVolumeDetails($id: ID!) {
        book(id: $id) {
          id
          title
          author
          price
          description
          stock
          coverImage
          category {
            id
            name
          }
        }
      }
    `;

    const { data } = await fetchGraphQL<SingleBookQueryResponse>(query, { id: unpackedParams.id });
    if (data?.book) {
      setBook(data.book);
    }
    setLoading(false);
  }, [unpackedParams.id]);

  // Synchronize dynamic asset mapping on view initialization
  useEffect(() => {
    let isMounted = true;

    const syncProductTimeline = async () => {
      await Promise.resolve(); // Safe yield boundary allocation
      if (isMounted) {
        await fetchSingleBook();
      }
    };

    syncProductTimeline();
    return () => {
      isMounted = false;
    };
  }, [fetchSingleBook]);

  // Execute purchase basket placement operation
  const handleAddToCart = async () => {
    if (!book) return;
    setAdding(true);

    const mutation = `#graphql
      mutation PushDetailBookToBasket($bookId: ID!, $quantity: Int!) {
        addItemToCart(bookId: $bookId, quantity: $quantity) {
          id
        }
      }
    `;

    await fetchGraphQL(mutation, { bookId: book.id, quantity: 1 });
    await refreshSession();

    // Enforce spec-compliant 400ms flash reset micro-timer
    setTimeout(() => {
      setAdding(false);
    }, 400);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-bg-main flex items-center justify-center font-mono text-[0.85rem] text-text-muted">
        streaming volume metadata ledger records...
      </div>
    );
  }

  if (!book) {
    return (
      <div className="min-h-screen bg-bg-main flex flex-col items-center justify-center space-y-4">
        <p className="font-serif italic text-[1rem] text-text-muted">
          the requested lit volume does not exist in our directory trees.
        </p>
        <Link href="/" className="font-mono text-[0.8rem] text-accent-cta underline uppercase">
          return to index
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-bg-main text-text-primary selection:bg-accent-cta selection:text-white">
      {/* Persisted Layout Navigation Layer */}
      <Header />

      {/* Main Structural Detail Segment with Exaggerated Padding */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-12 md:py-20">
        <div className="mb-10 select-none">
          <button 
            onClick={() => router.back()} 
            className="font-mono text-[0.8rem] text-text-muted hover:text-text-primary transition-editorial cursor-pointer"
          >
            ← back to catalog shelf
          </button>
        </div>

        {/* 2-Column Split Print Arrangement */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-12 lg:gap-16 items-start">
          
          {/* Left Canvas Panel: Image Frame Box Wrapper (5 Columns wide) */}
          <div className="md:col-span-5 bg-[#eae6dc] border border-border-subtle p-8 flex items-center justify-center aspect-[3/4] relative select-none">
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
              <div className="text-center font-mono text-text-muted uppercase text-[0.75rem]">
                archival composition registry row
              </div>
            )}

            {book.stock <= 0 && (
              <div className="absolute inset-0 bg-bg-main/80 flex items-center justify-center z-10 p-4">
                <span className="font-mono text-[0.75rem] text-accent-cta uppercase tracking-wider border border-accent-cta px-3 py-1.5">
                  volume out of print
                </span>
              </div>
            )}
          </div>

          {/* Right Canvas Panel: Typographical Stack Information (7 Columns wide) */}
          <div className="md:col-span-7 space-y-6 md:pt-4">
            
            {/* Category Node Tag Indicator */}
            <div className="select-none">
              <span className="font-mono text-[0.7rem] bg-text-primary/5 text-text-muted px-2.5 py-1 uppercase tracking-tight">
                category index: {book.category.name.toLowerCase()}
              </span>
            </div>

            {/* Print Hierarchy Header */}
            <div className="space-y-2">
              <h1 className="font-serif text-3xl md:text-4xl lg:text-5xl font-medium leading-[1.15] text-text-primary tracking-tight">
                {book.title}
              </h1>
              <p className="font-mono text-[0.85rem] text-text-muted uppercase tracking-wide pt-1">
                by {book.author.toLowerCase()}
              </p>
            </div>

            {/* Dynamic Numeric Value Segment */}
            <div className="border-y border-border-subtle py-4 flex items-center justify-between select-none">
              <span className="font-mono text-[0.8rem] text-text-muted">value appraisal settlement:</span>
              <span className="font-mono text-[1.25rem] font-medium text-text-primary">
                ${book.price.toFixed(2)}
              </span>
            </div>

            {/* Serif Body Paragraph Description Block */}
            <div className="prose max-w-none">
              <p className="font-serif text-[1rem] leading-relaxed text-text-primary whitespace-pre-line">
                {book.description || 'this rare literary printing remains unlogged inside current textual overview records. please reference external editorial directory structures for explicit conceptual abstract frameworks.'}
              </p>
            </div>

            {/* Inline Action Interaction Trigger Platform Box */}
            <div className="pt-6 border-t border-border-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-4 select-none">
              <div className="font-mono text-[0.72rem] text-text-muted uppercase space-y-0.5">
                <div>inventory volume status: {book.stock > 0 ? `${book.stock} ledger nodes ready` : 'exhausted'}</div>
                <div>distribution matrix: immediate allocation</div>
              </div>

              <button
                onClick={handleAddToCart}
                disabled={book.stock <= 0}
                className={`font-mono text-[0.8rem] uppercase tracking-wider px-6 py-3 transition-editorial select-none cursor-pointer border ${
                  book.stock <= 0
                    ? 'border-border-subtle text-text-muted cursor-not-allowed'
                    : adding
                    ? 'bg-text-primary text-bg-main border-text-primary'
                    : 'bg-accent-cta text-white border-accent-cta hover:bg-text-primary hover:border-text-primary'
                }`}
                style={{ borderRadius: '0px' }}
              >
                {adding ? 'adding...' : 'append to collection basket'}
              </button>
            </div>

          </div>
        </div>
      </main>

      {/* Hidden Transaction Side Canvas Layer */}
      <CartDrawer />
    </div>
  );
}