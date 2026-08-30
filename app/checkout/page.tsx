// app/checkout/page.tsx
'use client';

import React, { useEffect, useState, useCallback, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useApp } from '../lib/AppContext';
import { fetchGraphQL } from '../lib/graphqlClient';
import { usePincodeVerifier } from '../lib/usePincodeVerifier';
import AddressFormModal, { Address } from '../components/AddressFormModal';
import { ROUTES, PINCODE_LENGTH, PHONE_NUMBER_LENGTH } from '../lib/constants';
import { formatPrice } from '../lib/utils';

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
  const { user, refreshSession, loading: authLoading } = useApp();
  const router = useRouter();

  // Redirect admin users away from checkout
  useEffect(() => {
    if (!authLoading && user?.role === 'ADMIN') {
      router.push(ROUTES.HOME);
    }
  }, [user, authLoading, router]);

  const [items, setItems] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [processing, setProcessing] = useState<boolean>(false);

  // Form states
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [phone, setPhone] = useState('');

  // Address selection state
  const [selectedAddressId, setSelectedAddressId] = useState<string>('');
  const [addresses, setAddresses] = useState<Address[]>([]);

  // Pincode verification state
  const [pincodeError, setPincodeError] = useState<string | null>(null);
  const { isVerifying: isVerifyingPincode, verifyDebounced } = usePincodeVerifier({
    onSuccess: ({ city }) => {
      setCity(city || '');
      setPincodeError(null);
    },
    onError: (error) => {
      setPincodeError(error);
      if (!defaultAddress) setCity('');
    },
  });

  // Phone validation state
  const [phoneError, setPhoneError] = useState<string | null>(null);

  // Address form modal state (for adding new address)
  const [isAddressFormOpen, setIsAddressFormOpen] = useState(false);

  // Ref to track if we already prefilled the form from user data
  const hasPrefilledRef = useRef(false);

  // Get default address and user phone
  const defaultAddress = user?.addresses?.find(addr => addr.isDefault);
  const userPhone = user?.phone;

  // --- Load cart items ---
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

  // --- Load addresses from user ---
  useEffect(() => {
    if (user) {
      setAddresses(user.addresses || []);
    }
  }, [user]);

  // --- Prefill form with default address and phone ---
  useEffect(() => {
    if (user && !loading && !hasPrefilledRef.current) {
      const timer = setTimeout(() => {
        if (defaultAddress) {
          setAddress(defaultAddress.addressLine1);
          setCity(defaultAddress.city);
          setPostalCode(defaultAddress.postalCode);
          setSelectedAddressId(defaultAddress.id);
        }
        if (userPhone) {
          setPhone(userPhone);
        }
        hasPrefilledRef.current = true;
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [user, loading, defaultAddress, userPhone]);

  // --- Load Razorpay script ---
  useEffect(() => {
    let isMounted = true;

    const initializeCheckoutLifecycle = async () => {
      await Promise.resolve();
      if (!isMounted) return;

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

  // --- Address selection handler ---
  const handleAddressSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const id = e.target.value;
    setSelectedAddressId(id);
    if (id === '__new') {
      openAddressForm();
      return;
    }
    if (id) {
      const addr = addresses.find(a => a.id === id);
      if (addr) {
        setAddress(addr.addressLine1);
        setCity(addr.city);
        setPostalCode(addr.postalCode);
      }
    } else {
      setAddress('');
      setCity('');
      setPostalCode('');
    }
  };

  // --- Pincode verification for checkout form ---
  const handlePincodeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/\D/g, '').slice(0, PINCODE_LENGTH);
    setPostalCode(value);
    if (value.length < PINCODE_LENGTH) {
      if (!defaultAddress) setCity('');
      setPincodeError(null);
      return;
    }
    verifyDebounced(value);
  };

  // --- Phone validation ---
  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/\D/g, '').slice(0, PHONE_NUMBER_LENGTH);
    setPhone(value);

    if (value.length === 0) {
      setPhoneError(null);
    } else if (value.length !== PHONE_NUMBER_LENGTH) {
      setPhoneError(`Phone number must be exactly ${PHONE_NUMBER_LENGTH} digits.`);
    } else {
      setPhoneError(null);
    }
  };

  // --- Address form modal handlers ---
  const openAddressForm = () => {
    setIsAddressFormOpen(true);
  };

  // --- Payment ---
  const totalCost = items.reduce((sum, item) => sum + item.book.price * item.quantity, 0);

  // Helper function to compare cart items by content
  const cartsAreEqual = (a: CartItem[], b: CartItem[]): boolean => {
    if (a.length !== b.length) return false;
    const key = (cartItems: CartItem[]) =>
      cartItems
        .map((i) => `${i.book.id}:${i.quantity}`)
        .sort()
        .join('|');
    return key(a) === key(b);
  };

  const handlePaymentPipeline = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!address.trim()) {
      alert('Please enter a delivery address.');
      return;
    }
    if (!city.trim()) {
      alert('Please enter a city.');
      return;
    }
    if (postalCode.length !== PINCODE_LENGTH) {
      setPincodeError(`Please enter a valid ${PINCODE_LENGTH}-digit PIN code.`);
      return;
    }
    if (phone.length !== PHONE_NUMBER_LENGTH) {
      setPhoneError(`Phone number must be exactly ${PHONE_NUMBER_LENGTH} digits.`);
      return;
    }

    if (items.length === 0 || !window.Razorpay) return;

    // Re-fetch the live cart to confirm it still matches what's displayed
    // before charging anything — the cart is shared across tabs/sessions,
    // so it may have changed since this page loaded.
    const freshCartQuery = `#graphql
      query RecheckCartBeforePayment {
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
    const { data: freshCartData } = await fetchGraphQL<CheckoutCartResponse>(freshCartQuery);
    const freshItems = freshCartData?.getCart?.items ?? [];

    if (!cartsAreEqual(items, freshItems)) {
      setItems(freshItems);
      alert(
        'Your cart changed since you opened this page (possibly in another tab). ' +
        'The order summary has been updated — please review the new total and click "Pay" again to continue.'
      );
      return;
    }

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

    const options: RazorpayOptions = {
      key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || 'rzp_test_placeholder',
      amount: orderMeta.totalAmount * 100,
      currency: 'USD',
      name: 'book bazaar //',
      description: `literature purchase ledger ref: #${orderMeta.id.slice(0, 8)}`,
      order_id: orderMeta.razorpayOrderId,
      handler: async function (response) {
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
        router.push(ROUTES.HOME);
      },
      prefill: {
        name: user?.name || 'anonymous collector',
        email: user?.email || 'collector@domain.com',
      },
      theme: {
        color: '#a34836',
      },
    };

    const rzp = new window.Razorpay(options);
    rzp.open();
    setProcessing(false);
  };

  // --- Loading state ---
  if (loading || authLoading) {
    return (
      <div className="min-h-screen bg-bg-main flex items-center justify-center font-mono text-[0.85rem] text-text-muted">
        compiling invoice settlement matrices...
      </div>
    );
  }

  // If admin, we already redirected, but guard to prevent rendering
  if (user?.role === 'ADMIN') {
    return null; // should not happen due to redirect
  }

  const isSubmitDisabled =
    processing ||
    isVerifyingPincode ||
    !!pincodeError ||
    !!phoneError ||
    phone.length !== PHONE_NUMBER_LENGTH ||
    postalCode.length !== PINCODE_LENGTH ||
    !address.trim() ||
    !city.trim();

  return (
    <div className="min-h-screen w-full bg-bg-main text-text-primary px-6 py-12 md:py-24 selection:bg-accent-cta selection:text-white">
      <div className="max-w-6xl mx-auto flex flex-col space-y-12">
        <div className="flex flex-col space-y-2 border-b border-border-subtle pb-6 select-none">
          <Link href={ROUTES.HOME} className="font-mono text-[0.8rem] text-text-muted hover:text-text-primary transition-editorial w-max mb-2">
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
            <Link href={ROUTES.HOME} className="font-mono text-[0.8rem] text-accent-cta underline mt-4 block">
              return to book stacks
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 md:gap-16 items-start">
            <form onSubmit={handlePaymentPipeline} className="lg:col-span-7 space-y-8">
              <h2 className="font-mono text-[0.85rem] uppercase tracking-wider text-text-muted border-b border-border-subtle pb-2">
                01 / delivery node registry destination
              </h2>

              <div className="space-y-6">
                {/* Address Selection Dropdown */}
                {addresses.length > 0 && (
                  <div className="space-y-1">
                    <label className="block font-mono text-[0.75rem] text-text-muted uppercase">
                      saved address
                    </label>
                    <select
                      value={selectedAddressId}
                      onChange={handleAddressSelect}
                      className="w-full bg-transparent border border-border-subtle focus:border-text-primary text-text-primary px-3 py-2 transition-editorial font-mono"
                      style={{ borderRadius: '0px' }}
                    >
                      <option value="">select a saved address</option>
                      {addresses.map((addr) => (
                        <option key={addr.id} value={addr.id}>
                          {addr.label || 'unnamed'} – {addr.addressLine1}, {addr.city}
                        </option>
                      ))}
                      <option value="__new">+ add new address</option>
                    </select>
                  </div>
                )}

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
                  {defaultAddress && (
                    <p className="font-mono text-[0.6rem] text-text-muted mt-1">
                      using default address; you may modify it.
                    </p>
                  )}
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
                    {isVerifyingPincode && (
                      <p className="font-mono text-[0.7rem] text-text-muted mt-1 animate-pulse">
                        verifying pincode...
                      </p>
                    )}
                  </div>

                  <div className="space-y-1">
                    <label className="block font-mono text-[0.75rem] text-text-muted uppercase">
                      postal routing index
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={postalCode}
                      onChange={handlePincodeChange}
                      placeholder="700001"
                      className={`w-full bg-transparent border-b focus:border-text-primary text-text-primary py-2 transition-editorial font-mono text-[0.85rem] ${
                        pincodeError ? 'border-accent-cta' : 'border-border-subtle'
                      }`}
                      style={{ borderRadius: '0px' }}
                    />
                    {pincodeError && (
                      <p className="font-mono text-[0.7rem] text-accent-cta mt-1">
                        {pincodeError}
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block font-mono text-[0.75rem] text-text-muted uppercase">
                    comms contact terminal phone line
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={phone}
                    onChange={handlePhoneChange}
                    placeholder="9830000000"
                    className={`w-full bg-transparent border-b focus:border-text-primary text-text-primary py-2 transition-editorial font-mono text-[0.85rem] ${
                      phoneError ? 'border-accent-cta' : 'border-border-subtle'
                    }`}
                    style={{ borderRadius: '0px' }}
                  />
                  {phoneError && (
                    <p className="font-mono text-[0.7rem] text-accent-cta mt-1">
                      {phoneError}
                    </p>
                  )}
                  {userPhone && !phoneError && phone === userPhone && (
                    <p className="font-mono text-[0.6rem] text-text-muted mt-1">
                      using saved phone number.
                    </p>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitDisabled}
                className="w-full bg-text-primary text-bg-main font-mono text-[0.85rem] uppercase tracking-wider py-4 transition-editorial hover:bg-accent-cta disabled:bg-text-muted cursor-pointer select-none"
                style={{ borderRadius: '0px' }}
              >
                {processing ? 'generating razorpay sequence...' : 'authorize billing transaction ledger'}
              </button>
            </form>

            <div className="lg:col-span-5 border border-text-primary bg-bg-main p-6 space-y-6">
              <h2 className="font-mono text-[0.85rem] uppercase tracking-wider text-text-primary border-b border-text-primary pb-3">
                02 / statement overview sheet
              </h2>

              <div className="space-y-4 max-h-[35vh] overflow-y-auto pr-1 no-scrollbar">
                {items.map((item) => (
                  <div key={item.id} className="flex justify-between items-start text-[0.85rem] border-b border-dashed border-border-subtle pb-3">
                    <div className="space-y-0.5 max-w-[75%]">
                      <p className="font-serif font-medium text-text-primary leading-tight">
                        {item.book.title.toLowerCase()}
                      </p>
                      <p className="font-mono text-[0.7rem] text-text-muted">
                        qty: {item.quantity} × {formatPrice(item.book.price)}
                      </p>
                    </div>
                    <span className="font-mono text-text-primary text-right whitespace-nowrap">
                      {formatPrice(item.book.price * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="space-y-2 pt-2">
                <div className="flex justify-between font-mono text-[0.75rem] text-text-muted">
                  <span>subtotal ledger rows:</span>
                  <span>{formatPrice(totalCost)}</span>
                </div>
                <div className="flex justify-between font-mono text-[0.75rem] text-text-muted">
                  <span>courier transit allocation:</span>
                  <span className="uppercase text-[0.7rem] tracking-tight">gratis [free]</span>
                </div>
                <div className="flex justify-between font-mono text-[0.9rem] text-text-primary font-medium pt-3 border-t border-text-primary">
                  <span>grand summary total:</span>
                  <span>{formatPrice(totalCost)}</span>
                </div>
              </div>

              <div className="bg-[#eae6dc] p-3 text-left border border-border-subtle">
                <p className="font-mono text-[0.68rem] text-text-muted leading-relaxed uppercase">
                  Notice: physical print volumes are bound immediately upon payment clearance signature. transaction settlement provided securely via razorpay end-to-end telemetry hooks.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Address Form Modal (for adding new address during checkout) */}
      <AddressFormModal
        isOpen={isAddressFormOpen}
        editingAddress={null}
        onClose={() => setIsAddressFormOpen(false)}
        onSaved={refreshSession}
      />
    </div>
  );
}