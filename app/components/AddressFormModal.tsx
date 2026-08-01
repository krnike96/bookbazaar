'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { fetchGraphQL } from '../lib/graphqlClient';
import { verifyPincode } from '../lib/pincode';

// --- Shared Address type ---
// Import this from here instead of redefining it locally in profile/page.tsx
// and checkout/page.tsx.
export interface Address {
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

interface AddressFormModalProps {
  isOpen: boolean;
  editingAddress: Address | null;
  onClose: () => void;
  /** Called after a successful create/update so the caller can refresh its address list. */
  onSaved: () => void | Promise<void>;
}

const emptyForm = {
  label: '',
  addressLine1: '',
  addressLine2: '',
  city: '',
  state: '',
  postalCode: '',
  country: 'India',
};

export default function AddressFormModal({
  isOpen,
  editingAddress,
  onClose,
  onSaved,
}: AddressFormModalProps) {
  const [addressForm, setAddressForm] = useState(emptyForm);
  const [submittingAddress, setSubmittingAddress] = useState(false);
  const [addressError, setAddressError] = useState<string | null>(null);
  const [isVerifyingPincode, setIsVerifyingPincode] = useState(false);

  const pincodeDebounceRef = useRef<NodeJS.Timeout | null>(null);

  // Populate the form whenever the modal opens (create vs edit)
  useEffect(() => {
    if (!isOpen) return;
    if (editingAddress) {
      setAddressForm({
        label: editingAddress.label || '',
        addressLine1: editingAddress.addressLine1,
        addressLine2: editingAddress.addressLine2 || '',
        city: editingAddress.city,
        state: editingAddress.state,
        postalCode: editingAddress.postalCode,
        country: editingAddress.country,
      });
    } else {
      setAddressForm(emptyForm);
    }
    setAddressError(null);
  }, [isOpen, editingAddress]);

  // Cleanup debounce on unmount
  useEffect(() => {
    return () => {
      if (pincodeDebounceRef.current) {
        clearTimeout(pincodeDebounceRef.current);
      }
    };
  }, []);

  const handleClose = () => {
    setAddressForm(emptyForm);
    setAddressError(null);
    onClose();
  };

  const handleAddressFormChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setAddressForm((prev) => ({ ...prev, [name]: value }));
  };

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

    if (pincodeDebounceRef.current) {
      clearTimeout(pincodeDebounceRef.current);
    }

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

    const mutation = editingAddress ? UPDATE_ADDRESS : CREATE_ADDRESS;
    const variables = editingAddress ? { id: editingAddress.id, input } : { input };

    const { errors } = await fetchGraphQL(mutation, variables);
    if (errors) {
      setAddressError(errors[0].message);
    } else {
      await onSaved();
      handleClose();
    }
    setSubmittingAddress(false);
  };

  if (!isOpen) return null;

  return (
    <>
      <div
        className="fixed inset-0 bg-text-primary/10 backdrop-blur-[1px] z-40"
        onClick={handleClose}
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
              onClick={handleClose}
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
                onClick={handleClose}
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
  );
}
