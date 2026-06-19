// app/checkout/page.tsx
'use client';

import React, { useEffect, useState, useCallback, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useApp } from '../lib/AppContext';
import { fetchGraphQL } from '../lib/graphqlClient';
import { verifyPincode } from '../lib/pincode';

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

interface Address {
  id: string;
  label: string | null;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  isDefault: boolean;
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

// GraphQL mutations for address creation (same as in profile)
const CREATE_ADDRESS = `#graphql
  mutation CreateAddress($input: AddressInput!) {
    createAddress(input: $input) {
      id
      label
      addressLine1
      addressLine2
      city
      state
      postalCode
      country
      isDefault
    }
  }
`;

export default function CheckoutPage() {
  const { user, refreshSession, loading: authLoading } = useApp();
  const router = useRouter();

  // Redirect admin users away from checkout
  useEffect(() => {
    if (!authLoading && user?.role === 'ADMIN') {
      router.push('/');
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
  const [isVerifyingPincode, setIsVerifyingPincode] = useState(false);
  const pincodeDebounceRef = useRef<NodeJS.Timeout | null>(null);

  // Phone validation state
  const [phoneError, setPhoneError] = useState<string | null>(null);

  // Address form modal state (for adding new address)
  const [isAddressFormOpen, setIsAddressFormOpen] = useState(false);
  const [addressForm, setAddressForm] = useState({
    label: '',
    addressLine1: '',
    addressLine2: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'India',
  });
  const [submittingAddress, setSubmittingAddress] = useState(false);
  const [addressFormError, setAddressFormError] = useState<string | null>(null);
  const [isVerifyingPincodeForm, setIsVerifyingPincodeForm] = useState(false);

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
    if (id) {
      const addr = addresses.find(a => a.id === id);
      if (addr) {
        setAddress(addr.addressLine1);
        setCity(addr.city);
        setPostalCode(addr.postalCode);
        // optionally fill city and state if needed
      }
    } else {
      // if "new address" is selected, clear fields
      setAddress('');
      setCity('');
      setPostalCode('');
    }
  };

  // --- Pincode verification for checkout form ---
  const verifyPincodeHandler = useCallback(async (pincode: string) => {
    const result = await verifyPincode(pincode);
    if (result.valid) {
      setCity(result.city || '');
      setPincodeError(null);
    } else {
      setPincodeError(result.error || 'Invalid PIN code.');
      if (!defaultAddress) setCity('');
    }
  }, [defaultAddress]);

  const handlePincodeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/\D/g, '').slice(0, 6);
    setPostalCode(value);

    if (pincodeDebounceRef.current) {
      clearTimeout(pincodeDebounceRef.current);
    }

    if (value.length < 6) {
      if (!defaultAddress) setCity('');
      setPincodeError(null);
      return;
    }

    pincodeDebounceRef.current = setTimeout(() => {
      verifyPincodeHandler(value);
    }, 500);
  };

  // --- Phone validation ---
  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/\D/g, '').slice(0, 10);
    setPhone(value);

    if (value.length === 0) {
      setPhoneError(null);
    } else if (value.length !== 10) {
      setPhoneError('Phone number must be exactly 10 digits.');
    } else {
      setPhoneError(null);
    }
  };

  // --- Address form modal handlers ---
  const resetAddressForm = () => {
    setAddressForm({
      label: '',
      addressLine1: '',
      addressLine2: '',
      city: '',
      state: '',
      postalCode: '',
      country: 'India',
    });
    setAddressFormError(null);
    setIsAddressFormOpen(false);
  };

  const openAddressForm = () => {
    resetAddressForm();
    setIsAddressFormOpen(true);
  };

  const handleAddressFormChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setAddressForm((prev) => ({ ...prev, [name]: value }));
  };

  const verifyPostalCodeForm = useCallback(async (pincode: string) => {
    if (pincode.length !== 6) return;
    setIsVerifyingPincodeForm(true);
    setAddressFormError(null);
    const result = await verifyPincode(pincode);
    setIsVerifyingPincodeForm(false);
    if (result.valid) {
      setAddressForm((prev) => ({
        ...prev,
        city: result.city || prev.city,
        state: result.state || prev.state,
      }));
    } else {
      setAddressFormError(result.error || 'Invalid PIN code.');
    }
  }, []);

  const handlePostalCodeFormChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/\D/g, '').slice(0, 6);
    setAddressForm((prev) => ({ ...prev, postalCode: value }));
    if (value.length === 6) {
      verifyPostalCodeForm(value);
    }
  };

  const handleAddressSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingAddress(true);
    setAddressFormError(null);

    const { label, addressLine1, addressLine2, city, state, postalCode, country } = addressForm;

    if (!addressLine1 || !city || !state || !postalCode) {
      setAddressFormError('Address line 1, city, state, and postal code are required.');
      setSubmittingAddress(false);
      return;
    }

    const input = {
      label: label || null,
      addressLine1,
      addressLine2: addressLine2 || null,
      city,
      state,
      postalCode,
      country,
    };

    const { errors } = await fetchGraphQL(CREATE_ADDRESS, { input });
    if (errors) {
      setAddressFormError(errors[0].message);
    } else {
      resetAddressForm();
      await refreshSession();
      // The user object will update, and the addresses list will refresh via the effect
      // Also select the new address (it will be default if first)
    }
    setSubmittingAddress(false);
  };

  // --- Payment ---
  const totalCost = items.reduce((sum, item) => sum + item.book.price * item.quantity, 0);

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
    if (postalCode.length !== 6) {
      setPincodeError('Please enter a valid 6-digit PIN code.');
      return;
    }
    if (phone.length !== 10) {
      setPhoneError('Phone number must be exactly 10 digits.');
      return;
    }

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
        router.push('/');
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
    phone.length !== 10 ||
    postalCode.length !== 6 ||
    !address.trim() ||
    !city.trim();

  return (
    <div className="min-h-screen w-full bg-bg-main text-text-primary px-6 py-12 md:py-24 selection:bg-accent-cta selection:text-white">
      <div className="max-w-6xl mx-auto flex flex-col space-y-12">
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
                        qty: {item.quantity} × ${item.book.price.toFixed(2)}
                      </p>
                    </div>
                    <span className="font-mono text-text-primary text-right whitespace-nowrap">
                      ${(item.book.price * item.quantity).toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>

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
      {isAddressFormOpen && (
        <>
          <div
            className="fixed inset-0 bg-text-primary/10 backdrop-blur-[1px] z-40"
            onClick={resetAddressForm}
          />
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div
              className="w-full max-w-2xl bg-bg-main border border-border-subtle p-8 max-h-[90vh] overflow-y-auto"
              style={{ borderRadius: '0px' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-6">
                <h2 className="font-serif text-2xl font-normal">add new address</h2>
                <button
                  onClick={resetAddressForm}
                  className="font-mono text-[0.85rem] text-text-muted hover:text-text-primary transition-editorial"
                >
                  ✕
                </button>
              </div>

              {addressFormError && (
                <div className="mb-4 p-3 border border-accent-cta bg-accent-cta/5 text-accent-cta font-mono text-[0.8rem]">
                  error: {addressFormError}
                </div>
              )}

              <form onSubmit={handleAddressSubmit} className="space-y-5">
                <div>
                  <label className="block font-mono text-[0.75rem] text-text-muted uppercase tracking-wider mb-1">
                    label (optional)
                  </label>
                  <input
                    type="text"
                    name="label"
                    value={addressForm.label}
                    onChange={handleAddressFormChange}
                    placeholder="home, work, etc."
                    className="w-full bg-transparent border border-border-subtle focus:border-text-primary text-text-primary px-3 py-2 transition-editorial font-mono"
                    style={{ borderRadius: '0px' }}
                  />
                </div>

                <div>
                  <label className="block font-mono text-[0.75rem] text-text-muted uppercase tracking-wider mb-1">
                    address line 1 *
                  </label>
                  <input
                    type="text"
                    name="addressLine1"
                    value={addressForm.addressLine1}
                    onChange={handleAddressFormChange}
                    required
                    placeholder="12 archival boulevard"
                    className="w-full bg-transparent border border-border-subtle focus:border-text-primary text-text-primary px-3 py-2 transition-editorial font-mono"
                    style={{ borderRadius: '0px' }}
                  />
                </div>

                <div>
                  <label className="block font-mono text-[0.75rem] text-text-muted uppercase tracking-wider mb-1">
                    address line 2 (optional)
                  </label>
                  <input
                    type="text"
                    name="addressLine2"
                    value={addressForm.addressLine2}
                    onChange={handleAddressFormChange}
                    placeholder="floor, apartment, etc."
                    className="w-full bg-transparent border border-border-subtle focus:border-text-primary text-text-primary px-3 py-2 transition-editorial font-mono"
                    style={{ borderRadius: '0px' }}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block font-mono text-[0.75rem] text-text-muted uppercase tracking-wider mb-1">
                      city *
                    </label>
                    <input
                      type="text"
                      name="city"
                      value={addressForm.city}
                      onChange={handleAddressFormChange}
                      required
                      placeholder="calcutta"
                      className="w-full bg-transparent border border-border-subtle focus:border-text-primary text-text-primary px-3 py-2 transition-editorial font-mono"
                      style={{ borderRadius: '0px' }}
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[0.75rem] text-text-muted uppercase tracking-wider mb-1">
                      state *
                    </label>
                    <input
                      type="text"
                      name="state"
                      value={addressForm.state}
                      onChange={handleAddressFormChange}
                      required
                      placeholder="west bengal"
                      className="w-full bg-transparent border border-border-subtle focus:border-text-primary text-text-primary px-3 py-2 transition-editorial font-mono"
                      style={{ borderRadius: '0px' }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block font-mono text-[0.75rem] text-text-muted uppercase tracking-wider mb-1">
                      postal code *
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      name="postalCode"
                      value={addressForm.postalCode}
                      onChange={handlePostalCodeFormChange}
                      required
                      placeholder="700001"
                      className="w-full bg-transparent border border-border-subtle focus:border-text-primary text-text-primary px-3 py-2 transition-editorial font-mono"
                      style={{ borderRadius: '0px' }}
                    />
                    {isVerifyingPincodeForm && (
                      <p className="font-mono text-[0.7rem] text-text-muted mt-1 animate-pulse">
                        verifying pincode...
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block font-mono text-[0.75rem] text-text-muted uppercase tracking-wider mb-1">
                      country
                    </label>
                    <input
                      type="text"
                      name="country"
                      value={addressForm.country}
                      onChange={handleAddressFormChange}
                      placeholder="India"
                      className="w-full bg-transparent border border-border-subtle focus:border-text-primary text-text-primary px-3 py-2 transition-editorial font-mono"
                      style={{ borderRadius: '0px' }}
                    />
                  </div>
                </div>

                <div className="flex gap-4 pt-4 border-t border-border-subtle">
                  <button
                    type="submit"
                    disabled={submittingAddress}
                    className="flex-1 bg-text-primary text-bg-main font-mono text-[0.85rem] uppercase tracking-wider py-3 transition-editorial hover:bg-accent-cta disabled:bg-text-muted"
                    style={{ borderRadius: '0px' }}
                  >
                    {submittingAddress ? 'saving...' : 'add address'}
                  </button>
                  <button
                    type="button"
                    onClick={resetAddressForm}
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
    </div>
  );
}