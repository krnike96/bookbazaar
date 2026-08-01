'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useApp } from '../lib/AppContext';
import { fetchGraphQL } from '../lib/graphqlClient';
import { formatPrice } from '../lib/utils';
import { ROUTES } from '../lib/constants';

interface CartItem {
  id: string;
  quantity: number;
  book: {
    id: string;
    title: string;
    author: string;
    price: number;
  };
}

interface GetCartResponse {
  getCart: {
    id: string;
    items: CartItem[];
  };
}

export default function CartDrawer() {
  const { isCartOpen, setCartOpen, refreshSession, user } = useApp();
  const [items, setItems] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  const fetchCartItems = async () => {
    setLoading(true);
    const query = `#graphql
      query GetCartDrawerDetails {
        getCart {
          id
          items {
            id
            quantity
            book {
              id
              title
              author
              price
            }
          }
        }
      }
    `;
    const { data } = await fetchGraphQL<GetCartResponse>(query);
    if (data?.getCart) {
      setItems(data.getCart.items);
    }
    setLoading(false);
  };

  useEffect(() => {
    let isMounted = true;

    const syncDrawerState = async () => {
      await Promise.resolve();
      if (!isMounted) return;
      if (isCartOpen) {
        await fetchCartItems();
      }
    };

    syncDrawerState();
    return () => {
      isMounted = false;
    };
  }, [isCartOpen]);

  const updateQuantity = async (cartItemId: string, newQty: number) => {
    if (newQty < 1) return;
    if (user?.role === 'ADMIN') return; // disable for admin

    const query = `#graphql
      mutation ChangeCartQuantity($itemId: ID!, $quantity: Int!) {
        updateCartItemQuantity(itemId: $itemId, quantity: $quantity) {
          id
        }
      }
    `;

    const { errors } = await fetchGraphQL(query, {
      itemId: cartItemId,
      quantity: newQty
    });

    if (errors && errors.length > 0) {
      console.error("GraphQL Cart Update Exception Logged:", JSON.stringify(errors, null, 2));
    }

    await fetchCartItems();
    await refreshSession();
  };

  const removeItem = async (cartItemId: string) => {
    if (user?.role === 'ADMIN') return;

    const query = `#graphql
      mutation DropCartLineItem($itemId: ID!) {
        removeItemFromCart(itemId: $itemId) {
          id
        }
      }
    `;

    const { errors } = await fetchGraphQL(query, {
      itemId: cartItemId
    });

    if (errors && errors.length > 0) {
      console.error("GraphQL Cart Line Removal Exception Logged:", JSON.stringify(errors, null, 2));
    }

    await fetchCartItems();
    await refreshSession();
  };

  const totalCost = items.reduce((sum, item) => sum + item.book.price * item.quantity, 0);
  const isAdmin = user?.role === 'ADMIN';

  return (
    <>
      {/* Dim Overlay sheet */}
      <div
        onClick={() => setCartOpen(false)}
        className={`fixed inset-0 bg-text-primary/10 backdrop-blur-[1px] z-40 transition-opacity duration-300 ${
          isCartOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      />

      {/* Structural Right Drawer Panel */}
      <div
        className="fixed top-0 right-0 h-full w-full sm:w-[450px] bg-bg-main border-l border-l-border-subtle z-50 transform transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] p-8 flex flex-col justify-between"
        style={{ transform: isCartOpen ? 'translateX(0)' : 'translateX(100%)' }}
      >
        <div>
          {/* Drawer Top Meta Bar */}
          <div className="flex items-center justify-between border-b border-border-subtle pb-4 mb-6">
            <h3 className="font-mono text-[0.85rem] font-medium uppercase tracking-wider text-text-primary">
              your basket //
            </h3>
            <button
              onClick={() => setCartOpen(false)}
              className="font-mono text-[0.85rem] text-text-muted hover:text-text-primary transition-editorial flex items-center space-x-1 cursor-pointer bg-transparent border-none outline-none p-0"
            >
              <span>close</span>
              <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="square" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Core Basket Listing Lines */}
          {loading ? (
            <p className="font-mono text-[0.85rem] text-text-muted py-8 animate-pulse">retrieving structural data state...</p>
          ) : items.length === 0 ? (
            <p className="font-serif text-[0.95rem] text-text-muted italic py-12">the basket is empty.</p>
          ) : (
            <div className="space-y-6 max-h-[60vh] overflow-y-auto pr-2 no-scrollbar">
              {items.map((item) => (
                <div key={item.id} className="border-b border-border-subtle pb-4 flex items-start justify-between">
                  <div className="space-y-1">
                    <h4 className="font-serif text-[1rem] font-normal leading-tight text-text-primary">
                      {item.book.title}
                    </h4>
                    <p className="font-mono text-[0.75rem] text-text-muted">
                      by {item.book.author.toLowerCase()}
                    </p>
                    {/* Stepper Counters */}
                    <div className="flex items-center space-x-2 mt-3">
                      <button
                        onClick={() => updateQuantity(item.id, item.quantity - 1)}
                        disabled={isAdmin}
                        className={`w-6 h-6 border border-border-subtle flex items-center justify-center font-mono text-[0.75rem] transition-editorial cursor-pointer bg-transparent outline-none ${
                          isAdmin ? 'opacity-50 cursor-not-allowed' : 'hover:border-text-primary text-text-muted hover:text-text-primary'
                        }`}
                        style={{ borderRadius: '0px' }}
                      >
                        -
                      </button>
                      <span className="font-mono text-[0.8rem] px-2">{item.quantity}</span>
                      <button
                        onClick={() => updateQuantity(item.id, item.quantity + 1)}
                        disabled={isAdmin}
                        className={`w-6 h-6 border border-border-subtle flex items-center justify-center font-mono text-[0.75rem] transition-editorial cursor-pointer bg-transparent outline-none ${
                          isAdmin ? 'opacity-50 cursor-not-allowed' : 'hover:border-text-primary text-text-muted hover:text-text-primary'
                        }`}
                        style={{ borderRadius: '0px' }}
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div className="text-right space-y-2">
                    <span className="font-mono text-[0.85rem] text-text-primary block">
                      {formatPrice(item.book.price * item.quantity)}
                    </span>
                    <button
                      onClick={() => removeItem(item.id)}
                      disabled={isAdmin}
                      className={`font-mono text-[0.7rem] block ml-auto cursor-pointer bg-transparent border-none outline-none p-0 ${
                        isAdmin ? 'text-text-muted cursor-not-allowed' : 'text-accent-cta hover:underline'
                      }`}
                    >
                      {isAdmin ? 'disabled' : 'remove'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Bottom Summary Panel */}
        {items.length > 0 && (
          <div className="border-t border-text-primary pt-6 mt-4 space-y-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[0.85rem] text-text-muted">subtotal row ledger:</span>
              <span className="font-mono text-[1rem] font-medium text-text-primary">{formatPrice(totalCost)}</span>
            </div>
            {isAdmin ? (
              <div className="w-full bg-border-subtle text-text-muted font-mono text-[0.85rem] text-center py-3 tracking-wide uppercase select-none">
                admin accounts cannot place orders
              </div>
            ) : (
              <Link
                href={ROUTES.CHECKOUT}
                onClick={() => setCartOpen(false)}
                className="w-full bg-accent-cta text-bg-main font-mono text-[0.85rem] text-center block py-3 tracking-wide transition-editorial hover:bg-text-primary uppercase select-none"
                style={{ borderRadius: '0px' }}
              >
                proceed to checkout ledger
              </Link>
            )}
          </div>
        )}
      </div>
    </>
  );
}