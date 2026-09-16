// app/profile/page.tsx
'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useApp } from '../lib/AppContext';
import { fetchGraphQL } from '../lib/graphqlClient';
import AddressFormModal, { Address } from '../components/AddressFormModal';
import OrderCard, { Order } from '../components/OrderCard';
import { ROUTES, PHONE_NUMBER_LENGTH } from '../lib/constants';
import { formatPrice } from '../lib/utils';

interface Book {
  id: string;
  title: string;
  author: string;
  price: number;
  coverImage: string | null;
}

// --- Queries & Mutations ---
const UPDATE_USER_PHONE = `#graphql
  mutation UpdateUserPhone($phone: String!) {
    updateUserPhone(phone: $phone) {
      id
      phone
    }
  }
`;



const DELETE_ADDRESS = `#graphql
  mutation DeleteAddress($id: ID!) {
    deleteAddress(id: $id) {
      id
    }
  }
`;

const SET_DEFAULT_ADDRESS = `#graphql
  mutation SetDefaultAddress($id: ID!) {
    setDefaultAddress(id: $id) {
      id
      isDefault
    }
  }
`;

const GET_USER_ORDERS = `#graphql
  query GetUserOrders {
    getUserOrders {
      id
      totalAmount
      status
      createdAt
      statusHistory {
        id
        status
        note
        createdAt
      }
      items {
        id
        quantity
        price
        book {
          id
          title
          author
        }
      }
    }
  }
`;



export default function ProfilePage() {
  const { user, refreshSession, loading: authLoading } = useApp();
  const router = useRouter();

  // --- Phone state ---
  const [phoneInput, setPhoneInput] = useState('');
  const [isSavingPhone, setIsSavingPhone] = useState(false);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [phoneSuccess, setPhoneSuccess] = useState(false);

  // --- Address form state ---
  const [isAddressFormOpen, setIsAddressFormOpen] = useState(false);
  const [editingAddress, setEditingAddress] = useState<Address | null>(null);

  // --- Address list ---
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // --- Orders state ---
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState<boolean>(true);
  const [ordersError, setOrdersError] = useState<string | null>(null);

  // --- Wishlist state ---
  const [wishlist, setWishlist] = useState<Book[]>([]);
  const [wishlistLoading, setWishlistLoading] = useState<boolean>(true);

  // Redirect if not authenticated
  useEffect(() => {
    if (!authLoading && !user) {
      router.push(ROUTES.LOGIN);
    }
  }, [user, authLoading, router]);

  // Update local state whenever user changes
  useEffect(() => {
    if (user) {
      setAddresses(user.addresses || []);
      setPhoneInput(user.phone || '');
    }
  }, [user]);

  // Fetch wishlist on mount and when user changes
  useEffect(() => {
    if (user) {
      setWishlistLoading(true);
      const query = `#graphql
        query GetWishlist {
          getWishlist {
            id
            title
            author
            price
            coverImage
          }
        }
      `;
      fetchGraphQL<{ getWishlist: Book[] }>(query).then(({ data }) => {
        if (data?.getWishlist) setWishlist(data.getWishlist);
        setWishlistLoading(false);
      });
    }
  }, [user]);

  const handleRemoveFromWishlist = async (bookId: string) => {
    const mutation = `#graphql
      mutation ToggleWishlist($bookId: ID!) {
        toggleWishlist(bookId: $bookId)
      }
    `;
    const { errors } = await fetchGraphQL(mutation, { bookId });
    if (!errors) {
      setWishlist((prev) => prev.filter((b) => b.id !== bookId));
    }
  };

  // Fetch orders on mount and when user changes
  useEffect(() => {
    if (user) {
      const fetchOrders = async () => {
        setOrdersLoading(true);
        setOrdersError(null);
        const { data, errors } = await fetchGraphQL<{ getUserOrders: Order[] }>(GET_USER_ORDERS);
        if (errors) {
          setOrdersError(errors[0]?.message || 'Failed to load orders.');
        } else if (data?.getUserOrders) {
          setOrders(data.getUserOrders);
        }
        setOrdersLoading(false);
      };
      fetchOrders();
    }
  }, [user]);



  // --- Phone update ---
  const handlePhoneSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = phoneInput.replace(/\D/g, '');
    if (cleanPhone.length !== PHONE_NUMBER_LENGTH) {
      setPhoneError(`Phone number must be exactly ${PHONE_NUMBER_LENGTH} digits.`);
      return;
    }
    setPhoneError(null);
    setIsSavingPhone(true);
    setPhoneSuccess(false);

    const { errors } = await fetchGraphQL(UPDATE_USER_PHONE, { phone: cleanPhone });
    if (errors) {
      setPhoneError(errors[0].message);
    } else {
      setPhoneSuccess(true);
      await refreshSession();
      setTimeout(() => setPhoneSuccess(false), 3000);
    }
    setIsSavingPhone(false);
  };

  // --- Address CRUD ---
  const openCreateForm = () => {
    setEditingAddress(null);
    setIsAddressFormOpen(true);
  };

  const openEditForm = (address: Address) => {
    setEditingAddress(address);
    setIsAddressFormOpen(true);
  };

  const handleDeleteAddress = async (id: string) => {
    if (!confirm('Are you sure you want to delete this address?')) return;
    setDeletingId(id);
    const { errors } = await fetchGraphQL(DELETE_ADDRESS, { id });
    if (errors) {
      alert(`Failed to delete: ${errors[0].message}`);
    } else {
      await refreshSession();
    }
    setDeletingId(null);
  };

  const handleSetDefault = async (id: string) => {
    const { errors } = await fetchGraphQL(SET_DEFAULT_ADDRESS, { id });
    if (errors) {
      alert(`Failed to set default: ${errors[0].message}`);
    } else {
      await refreshSession();
    }
  };

  // --- Loading & auth ---
  if (authLoading) {
    return (
      <div className="min-h-screen bg-bg-main flex items-center justify-center font-mono text-[0.85rem] text-text-muted animate-pulse">
        loading profile...
      </div>
    );
  }

  if (!user) return null; // will redirect

  return (
    <div className="min-h-screen bg-bg-main text-text-primary selection:bg-accent-cta selection:text-white">
      <main className="max-w-4xl w-full mx-auto px-6 py-12 md:py-16">
        {/* Breadcrumb */}
        <div className="mb-12 select-none">
          <Link
            href={ROUTES.HOME}
            className="font-mono text-[0.85rem] text-text-muted hover:text-text-primary transition-editorial"
          >
            ← return to catalog ledger
          </Link>
        </div>

        {/* Profile Header */}
        <div className="mb-12">
          <h1 className="font-serif text-4xl md:text-5xl font-normal tracking-tight leading-[1.1]">
            your profile //
          </h1>
          <p className="font-serif text-[1.1rem] text-text-muted mt-2 leading-relaxed">
            manage your personal details, saved addresses, and order history.
          </p>
        </div>

        {/* User Info */}
        <section className="mb-12 border border-border-subtle p-6 md:p-8 space-y-4">
          <h2 className="font-mono text-[0.85rem] uppercase tracking-wider text-text-muted">
            account details
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <p className="font-mono text-[0.7rem] text-text-muted uppercase">name</p>
              <p className="font-serif text-[1.1rem]">{user.name}</p>
            </div>
            <div>
              <p className="font-mono text-[0.7rem] text-text-muted uppercase">email</p>
              <p className="font-serif text-[1.1rem]">{user.email}</p>
            </div>
            <div>
              <p className="font-mono text-[0.7rem] text-text-muted uppercase">role</p>
              <p className="font-serif text-[1.1rem] lowercase">{user.role}</p>
            </div>
          </div>
        </section>

        {/* Phone Update */}
        <section className="mb-12 border border-border-subtle p-6 md:p-8 space-y-4">
          <h2 className="font-mono text-[0.85rem] uppercase tracking-wider text-text-muted">
            contact phone
          </h2>
          <form onSubmit={handlePhoneSubmit} className="flex flex-wrap items-end gap-4">
            <div className="flex-1 min-w-[200px]">
              <label className="block font-mono text-[0.75rem] text-text-muted uppercase mb-1">
                phone number
              </label>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                value={phoneInput}
                onChange={(e) => {
                  const val = e.target.value.replace(/\D/g, '').slice(0, 10);
                  setPhoneInput(val);
                  setPhoneError(null);
                }}
                placeholder="9830000000"
                className={`w-full bg-transparent border-b focus:border-text-primary text-text-primary py-2 transition-editorial font-mono text-[0.85rem] ${
                  phoneError ? 'border-accent-cta' : 'border-border-subtle'
                }`}
                style={{ borderRadius: '0px' }}
              />
              {phoneError && (
                <p className="font-mono text-[0.7rem] text-accent-cta mt-1">{phoneError}</p>
              )}
              {phoneSuccess && (
                <p className="font-mono text-[0.7rem] text-green-700 mt-1">phone updated successfully.</p>
              )}
            </div>
            <button
              type="submit"
              disabled={isSavingPhone}
              className="bg-text-primary text-bg-main font-mono text-[0.85rem] uppercase tracking-wider px-6 py-2 transition-editorial hover:bg-accent-cta disabled:bg-text-muted"
              style={{ borderRadius: '0px' }}
            >
              {isSavingPhone ? 'saving...' : 'update phone'}
            </button>
          </form>
        </section>

        {/* Addresses */}
        <section className="mb-12 border border-border-subtle p-6 md:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="font-mono text-[0.85rem] uppercase tracking-wider text-text-muted">
              saved addresses
            </h2>
            <button
              onClick={openCreateForm}
              className="bg-text-primary text-bg-main font-mono text-[0.75rem] uppercase tracking-wider px-4 py-1.5 transition-editorial hover:bg-accent-cta"
              style={{ borderRadius: '0px' }}
            >
              + add address
            </button>
          </div>

          {addresses.length === 0 ? (
            <p className="font-serif text-[1rem] text-text-muted italic py-4">
              you have no saved addresses.
            </p>
          ) : (
            <div className="space-y-4">
              {addresses.map((addr) => (
                <div
                  key={addr.id}
                  className={`border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                    addr.isDefault ? 'border-text-primary bg-[#f8f6f2]' : 'border-border-subtle'
                  }`}
                >
                  <div className="space-y-1 flex-1">
                    <div className="flex items-center gap-3">
                      <p className="font-serif font-medium text-text-primary">
                        {addr.label || 'unnamed address'}
                      </p>
                      {addr.isDefault && (
                        <span className="font-mono text-[0.6rem] uppercase tracking-wider text-text-muted border border-text-muted px-2 py-0.5">
                          default
                        </span>
                      )}
                    </div>
                    <p className="font-mono text-[0.8rem] text-text-muted">
                      {addr.addressLine1}
                      {addr.addressLine2 && `, ${addr.addressLine2}`}
                      <br />
                      {addr.city}, {addr.state} – {addr.postalCode}
                      <br />
                      {addr.country}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                    {!addr.isDefault && (
                      <button
                        onClick={() => handleSetDefault(addr.id)}
                        className="font-mono text-[0.75rem] text-text-muted hover:text-text-primary transition-editorial"
                      >
                        set default
                      </button>
                    )}
                    <button
                      onClick={() => openEditForm(addr)}
                      className="font-mono text-[0.75rem] text-text-primary hover:text-accent-cta transition-editorial"
                    >
                      edit
                    </button>
                    <button
                      onClick={() => handleDeleteAddress(addr.id)}
                      disabled={deletingId === addr.id}
                      className="font-mono text-[0.75rem] text-accent-cta hover:underline disabled:text-text-muted transition-editorial"
                    >
                      {deletingId === addr.id ? '...' : 'delete'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Saved Books Section */}
        <section className="mb-12 border border-border-subtle p-6 md:p-8 space-y-6">
          <h2 className="font-mono text-[0.85rem] uppercase tracking-wider text-text-muted">
            saved books
          </h2>

          {wishlistLoading ? (
            <p className="font-mono text-[0.85rem] text-text-muted animate-pulse">loading saved books...</p>
          ) : wishlist.length === 0 ? (
            <p className="font-serif text-[1rem] text-text-muted italic py-4">
              you have no saved books in your wishlist.
            </p>
          ) : (
            <div className="space-y-4">
              {wishlist.map((book) => (
                <div
                  key={book.id}
                  className="border border-border-subtle p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1 flex-1">
                    <Link
                      href={ROUTES.BOOK(book.id)}
                      className="font-serif font-medium text-text-primary hover:text-accent-cta transition-editorial block"
                    >
                      {book.title}
                    </Link>
                    <p className="font-mono text-[0.8rem] text-text-muted">
                      by {book.author.toLowerCase()}
                    </p>
                    <p className="font-mono text-[0.85rem] font-medium text-text-primary pt-1">
                      {formatPrice(book.price)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => handleRemoveFromWishlist(book.id)}
                      className="font-mono text-[0.75rem] text-accent-cta hover:underline transition-editorial"
                    >
                      remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Orders Section */}
        <section className="border border-border-subtle p-6 md:p-8 space-y-6">
          <h2 className="font-mono text-[0.85rem] uppercase tracking-wider text-text-muted">
            order history
          </h2>

          {ordersLoading ? (
            <p className="font-mono text-[0.85rem] text-text-muted animate-pulse">loading orders...</p>
          ) : ordersError ? (
            <p className="font-serif text-[1rem] text-accent-cta italic">{ordersError}</p>
          ) : orders.length === 0 ? (
            <p className="font-serif text-[1rem] text-text-muted italic py-4">
              you have not placed any orders yet.
            </p>
          ) : (
            <div className="space-y-8">
              {orders.map((order) => (
                <OrderCard key={order.id} order={order} />
              ))}
            </div>
          )}
        </section>

        {/* Address Form Modal */}
        <AddressFormModal
          isOpen={isAddressFormOpen}
          editingAddress={editingAddress}
          onClose={() => setIsAddressFormOpen(false)}
          onSaved={refreshSession}
        />
      </main>
    </div>
  );
}