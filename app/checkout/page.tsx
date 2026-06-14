'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useApp } from '../lib/AppContext';
import { fetchGraphQL } from '../lib/graphqlClient';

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

interface CheckoutCartResponse {
  getCart: {
    id: string;
    items: CartItem[];
  } | null;
}

interface CreateOrderResponse {
  createOrder: {
    id: string;
    totalAmount: number;
    razorpayOrderId: string;
  };
}

// Extend global window interface for Razorpay script initialization
interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  handler: (response: {
    razorpay_payment_id: string;
    razorpay_order_id: string;
    razorpay_signature: string;
  }) => void;
  prefill: {
    name: string;
    email: string;
  };
  theme: {
    color: string;
  };
}

interface RazorpayInstance {
  open: () => void;
}

type RazorpayConstructor = new (options: RazorpayOptions) => RazorpayInstance;

declare global {
  interface Window {
    Razorpay?: RazorpayConstructor;
  }
}

export default function CheckoutPage() {
  const { user, refreshSession } = useApp();
  const router = useRouter();

  const [items, setItems] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [processing, setProcessing] = useState<boolean>(false);

  // Form states matching structural directory specifications
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [phone, setPhone] = useState('');

  // Memoized cart items loader
  const loadInvoiceData = useCallback(async () => {
    setLoading(true);
    const query = `#graphql
      query GetCheckoutInvoiceDetails {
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
    const { data } = await fetchGraphQL<CheckoutCartResponse>(query);
    if (data?.getCart) {
      setItems(data.getCart.items);
    }
    setLoading(false);
  }, []);

  // Securely load the script frame and pull session vectors
  useEffect(() => {
    let isMounted = true;

    const initializeCheckoutLifecycle = async () => {
      await Promise.resolve(); // Safe execution yield to clear loop timers
      
      if (!isMounted) return;

      // Load external Razorpay script securely
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      document.body.appendChild(script);

      await loadInvoiceData();
    };

    initializeCheckoutLifecycle();

    return () => {
      isMounted = false;
    };
  }, [loadInvoiceData]);

  const totalCost = items.reduce((sum, item) => sum + item.book.price * item.quantity, 0);

  // Handle the backend order sequence mutation and prompt payment overlay modal
  const handlePaymentPipeline = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0 || !window.Razorpay) return;

    setProcessing(true);

    const mutation = `#graphql
      mutation InitiateCheckoutTransaction($address: String!, $city: String!, $postalCode: String!, $phone: String!) {
        createOrder(address: $address, city: $city, postalCode: $postalCode, phone: $phone) {
          id
          totalAmount
          razorpayOrderId
        }
      }
    `;

    const { data, errors } = await fetchGraphQL<CreateOrderResponse>(mutation, {
      address,
      city,
      postalCode,
      phone,
    });

    if (errors || !data?.createOrder) {
      alert('failed to allocate a signature order sequence inside database log.');
      setProcessing(false);
      return;
    }

    const orderMeta = data.createOrder;

    // Build options matching custom warm alabaster design patterns
    const options: RazorpayOptions = {
      key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || 'rzp_test_placeholder', 
      amount: orderMeta.totalAmount * 100, // Convert directly to paisa sub-units
      currency: 'INR',
      name: 'book bazaar //',
      description: `literature purchase ledger ref: #${orderMeta.id.slice(0, 8)}`,
      order_id: orderMeta.razorpayOrderId,
      handler: async function (response) {
        // Verify payment confirmation block sequence against back-end verification systems
        const verifyMutation = `#graphql
          mutation ConfirmTransactionSignature($orderId: ID!, $paymentId: String!, $signature: String!) {
            verifyPayment(orderId: $orderId, razorpayPaymentId: $paymentId, razorpaySignature: $signature) {
              id
              status
            }
          }
        `;

        await fetchGraphQL(verifyMutation, {
          orderId: orderMeta.id,
          paymentId: response.razorpay_payment_id,
          signature: response.razorpay_signature,
        });

        await refreshSession();
        router.push('/');
      },
      prefill: {
        name: user?.name || 'anonymous collector',
        email: user?.email || 'collector@domain.com',
      },
      theme: {
        color: '#a34836', // Strict Terracotta layout signature match
      },
    };

    const rzp = new window.Razorpay(options);
    rzp.open();
    setProcessing(false);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-bg-main flex items-center justify-center font-mono text-[0.85rem] text-text-muted">
        compiling invoice settlement matrices...
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-bg-main text-text-primary px-6 py-12 md:py-24 selection:bg-accent-cta selection:text-white">
      <div className="max-w-6xl mx-auto flex flex-col space-y-12">
        
        {/* Top Ledger Tracking Navigation Heading Bar */}
        <div className="flex flex-col space-y-2 border-b border-border-subtle pb-6 select-none">
          <Link href="/" className="font-mono text-[0.8rem] text-text-muted hover:text-text-primary transition-editorial w-max mb-2">
            ← abort transaction ledger
          </Link>
          <h1 className="font-serif text-3xl font-normal tracking-tight">
            settlement index ledger //
          </h1>
        </div>

        {items.length === 0 ? (
          <div className="py-16 text-center border border-dashed border-border-subtle">
            <p className="font-serif italic text-[1rem] text-text-muted">
              your basket row register contains zero line elements.
            </p>
            <Link href="/" className="font-mono text-[0.8rem] text-accent-cta underline mt-4 block">
              return to book stacks
            </Link>
          </div>
        ) : (
          /* Multi-Column Minimal Invoice Split Layout Grid Grid Grid */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 md:gap-16 items-start">
            
            {/* Left Hand: Delivery Destination Ledger Matrices (7 Columns Wide) */}
            <form onSubmit={handlePaymentPipeline} className="lg:col-span-7 space-y-8">
              <h2 className="font-mono text-[0.85rem] uppercase tracking-wider text-text-muted border-b border-border-subtle pb-2">
                01 / delivery node registry destination
              </h2>

              <div className="space-y-6">
                <div className="space-y-1">
                  <label className="block font-mono text-[0.75rem] text-text-muted uppercase">
                    street print destination address
                  </label>
                  <input
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="12 archival boulevard, floor 4"
                    className="w-full bg-transparent border-b border-border-subtle focus:border-text-primary text-text-primary py-2 transition-editorial font-mono text-[0.85rem]"
                    style={{ borderRadius: '0px' }}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div className="space-y-1">
                    <label className="block font-mono text-[0.75rem] text-text-muted uppercase">
                      municipality node / city
                    </label>
                    <input
                      type="text"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="calcutta"
                      className="w-full bg-transparent border-b border-border-subtle focus:border-text-primary text-text-primary py-2 transition-editorial font-mono text-[0.85rem]"
                      style={{ borderRadius: '0px' }}
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block font-mono text-[0.75rem] text-text-muted uppercase">
                      postal routing index
                    </label>
                    <input
                      type="text"
                      required
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                      placeholder="700001"
                      className="w-full bg-transparent border-b border-border-subtle focus:border-text-primary text-text-primary py-2 transition-editorial font-mono text-[0.85rem]"
                      style={{ borderRadius: '0px' }}
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block font-mono text-[0.75rem] text-text-muted uppercase">
                    comms contact terminal phone line
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98300 00000"
                    className="w-full bg-transparent border-b border-border-subtle focus:border-text-primary text-text-primary py-2 transition-editorial font-mono text-[0.85rem]"
                    style={{ borderRadius: '0px' }}
                  />
                </div>
              </div>

              {/* Stark Full-Width Purchase Invoice Trigger Button */}
              <button
                type="submit"
                disabled={processing}
                className="w-full bg-text-primary text-bg-main font-mono text-[0.85rem] uppercase tracking-wider py-4 transition-editorial hover:bg-accent-cta disabled:bg-text-muted cursor-pointer select-none"
                style={{ borderRadius: '0px' }}
              >
                {processing ? 'generating razorpay sequence...' : 'authorize billing transaction ledger'}
              </button>
            </form>

            {/* Right Hand: Structured Invoice Sheet wrapped inside clean 1px Box (5 Columns Wide) */}
            <div className="lg:col-span-5 border border-text-primary bg-bg-main p-6 space-y-6">
              <h2 className="font-mono text-[0.85rem] uppercase tracking-wider text-text-primary border-b border-text-primary pb-3">
                02 / statement overview sheet
              </h2>

              {/* Linear Row Elements Stack */}
              <div className="space-y-4 max-h-[35vh] overflow-y-auto pr-1 no-scrollbar">
                {items.map((item) => (
                  <div key={item.id} className="flex justify-between items-start text-[0.85rem] border-b border-dashed border-border-subtle pb-3">
                    <div className="space-y-0.5 max-w-[75%]">
                      <p className="font-serif font-medium text-text-primary leading-tight">
                        {item.book.title.toLowerCase()}
                      </p>
                      <p className="font-mono text-[0.7rem] text-text-muted">
                        qty: {item.quantity} × ${item.book.price.toFixed(2)}
                      </p>
                    </div>
                    <span className="font-mono text-text-primary text-right whitespace-nowrap">
                      ${(item.book.price * item.quantity).toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>

              {/* Total Settlement Calculation Ledger Segment */}
              <div className="space-y-2 pt-2">
                <div className="flex justify-between font-mono text-[0.75rem] text-text-muted">
                  <span>subtotal ledger rows:</span>
                  <span>${totalCost.toFixed(2)}</span>
                </div>
                <div className="flex justify-between font-mono text-[0.75rem] text-text-muted">
                  <span>courier transit allocation:</span>
                  <span className="uppercase text-[0.7rem] tracking-tight">gratis [free]</span>
                </div>
                <div className="flex justify-between font-mono text-[0.9rem] text-text-primary font-medium pt-3 border-t border-text-primary">
                  <span>grand summary total:</span>
                  <span>${totalCost.toFixed(2)}</span>
                </div>
              </div>

              {/* Security Warning Footnote */}
              <div className="bg-[#eae6dc] p-3 text-left border border-border-subtle">
                <p className="font-mono text-[0.68rem] text-text-muted leading-relaxed uppercase">
                  Notice: physical print volumes are bound immediately upon payment clearance signature. transaction settlement provided securely via razorpay end-to-end telemetry hooks.
                </p>
              </div>

            </div>

          </div>
        )}
      </div>
    </div>
  );
}