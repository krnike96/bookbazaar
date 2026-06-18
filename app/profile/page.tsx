// app/profile/page.tsx
'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useApp } from '../lib/AppContext';
import { fetchGraphQL } from '../lib/graphqlClient';
import { verifyPincode } from '../lib/pincode';

// --- Types ---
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
  createdAt: string;
  updatedAt: string;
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

const UPDATE_ADDRESS = `#graphql
  mutation UpdateAddress($id: ID!, $input: UpdateAddressInput!) {
    updateAddress(id: $id, input: $input) {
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

export default function ProfilePage() {
  const { user, refreshSession, loading: authLoading } = useApp();
  const router = useRouter();

  // Local state for phone editing
  const [phoneInput, setPhoneInput] = useState('');
  const [isSavingPhone, setIsSavingPhone] = useState(false);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [phoneSuccess, setPhoneSuccess] = useState(false);

  // Address form state (for create/edit)
  const [isAddressFormOpen, setIsAddressFormOpen] = useState(false);
  const [editingAddress, setEditingAddress] = useState<Address | null>(null);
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
  const [addressError, setAddressError] = useState<string | null>(null);
  const [isVerifyingPincode, setIsVerifyingPincode] = useState(false);

  // Address list
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Refs for debouncing pincode verification
  const pincodeDebounceRef = useRef<NodeJS.Timeout | null>(null);

  // Redirect if not authenticated
  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login');
    }
  }, [user, authLoading, router]);

  // Update local state whenever user changes (no guard, always sync)
  useEffect(() => {
    if (user) {
      setAddresses(user.addresses || []);
      setPhoneInput(user.phone || '');
    }
  }, [user]);

  // Cleanup debounce on unmount
  useEffect(() => {
    return () => {
      if (pincodeDebounceRef.current) {
        clearTimeout(pincodeDebounceRef.current);
      }
    };
  }, []);

  // --- Phone update ---
  const handlePhoneSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleanPhone = phoneInput.replace(/\D/g, '');
    if (cleanPhone.length !== 10) {
      setPhoneError('Phone number must be exactly 10 digits.');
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
      await refreshSession(); // This updates user, triggering the effect above
      setTimeout(() => setPhoneSuccess(false), 3000);
    }
    setIsSavingPhone(false);
  };

  // --- Address CRUD ---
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
    setEditingAddress(null);
    setAddressError(null);
    setIsAddressFormOpen(false);
  };

  const openCreateForm = () => {
    resetAddressForm();
    setIsAddressFormOpen(true);
  };

  const openEditForm = (address: Address) => {
    setEditingAddress(address);
    setAddressForm({
      label: address.label || '',
      addressLine1: address.addressLine1,
      addressLine2: address.addressLine2 || '',
      city: address.city,
      state: address.state,
      postalCode: address.postalCode,
      country: address.country,
    });
    setAddressError(null);
    setIsAddressFormOpen(true);
  };

  const handleAddressFormChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setAddressForm((prev) => ({ ...prev, [name]: value }));
  };

  // --- Pincode verification for address form ---
  const verifyPostalCode = useCallback(async (pincode: string) => {
    if (pincode.length !== 6) return;

    setIsVerifyingPincode(true);
    setAddressError(null);
    const result = await verifyPincode(pincode);
    setIsVerifyingPincode(false);

    if (result.valid) {
      setAddressForm((prev) => ({
        ...prev,
        city: result.city || prev.city,
        state: result.state || prev.state,
      }));
    } else {
      setAddressError(result.error || 'Invalid PIN code.');
    }
  }, []);

  const handlePostalCodeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/\D/g, '').slice(0, 6);
    setAddressForm((prev) => ({ ...prev, postalCode: value }));

    // Clear previous debounce
    if (pincodeDebounceRef.current) {
      clearTimeout(pincodeDebounceRef.current);
    }

    // Only verify if we have 6 digits
    if (value.length === 6) {
      pincodeDebounceRef.current = setTimeout(() => {
        verifyPostalCode(value);
      }, 500);
    }
  };

  const handleAddressSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingAddress(true);
    setAddressError(null);

    const { label, addressLine1, addressLine2, city, state, postalCode, country } = addressForm;

    if (!addressLine1 || !city || !state || !postalCode) {
      setAddressError('Address line 1, city, state, and postal code are required.');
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

    let mutation;
    let variables;
    if (editingAddress) {
      mutation = UPDATE_ADDRESS;
      variables = { id: editingAddress.id, input };
    } else {
      mutation = CREATE_ADDRESS;
      variables = { input };
    }

    const { errors } = await fetchGraphQL(mutation, variables);
    if (errors) {
      setAddressError(errors[0].message);
    } else {
      resetAddressForm();
      await refreshSession(); // Updates user → triggers effect
    }
    setSubmittingAddress(false);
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
            href="/"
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
            manage your personal details and saved addresses.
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
        <section className="border border-border-subtle p-6 md:p-8 space-y-6">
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

        {/* Address Form Modal */}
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
                  <h2 className="font-serif text-2xl font-normal">
                    {editingAddress ? 'edit address' : 'add new address'}
                  </h2>
                  <button
                    onClick={resetAddressForm}
                    className="font-mono text-[0.85rem] text-text-muted hover:text-text-primary transition-editorial"
                  >
                    ✕
                  </button>
                </div>

                {addressError && (
                  <div className="mb-4 p-3 border border-accent-cta bg-accent-cta/5 text-accent-cta font-mono text-[0.8rem]">
                    error: {addressError}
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
                        onChange={handlePostalCodeChange}
                        required
                        placeholder="700001"
                        className="w-full bg-transparent border border-border-subtle focus:border-text-primary text-text-primary px-3 py-2 transition-editorial font-mono"
                        style={{ borderRadius: '0px' }}
                      />
                      {isVerifyingPincode && (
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
                      {submittingAddress ? 'saving...' : editingAddress ? 'update address' : 'add address'}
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
      </main>
    </div>
  );
}