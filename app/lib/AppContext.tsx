// app/lib/AppContext.tsx
'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { fetchGraphQL } from './graphqlClient';
import { BOOKBAZAAR_TOKEN_KEY } from './constants';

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

interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  phone: string | null;        // <-- added
  addresses: Address[];         // <-- added
}

interface CartItemSnapshot {
  quantity: number;
}

interface MeQueryResponse {
  me: User | null;
  getCart: {
    items: CartItemSnapshot[];
  } | null;
}

interface AppContextType {
  user: User | null;
  cartCount: number;
  isCartOpen: boolean;
  searchFilter: string;
  activeCategoryId: string;
  loading: boolean;
  setSearchFilter: (s: string) => void;
  setActiveCategoryId: (id: string) => void;
  setCartOpen: (open: boolean) => void;
  refreshSession: () => Promise<void>;
  logout: () => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const ME_QUERY = `#graphql
  query FetchCurrentUserContext {
    me {
      id
      name
      email
      role
      phone
      addresses {
        id
        label
        addressLine1
        addressLine2
        city
        state
        postalCode
        country
        isDefault
        createdAt
        updatedAt
      }
    }
    getCart {
      items {
        quantity
      }
    }
  }
`;

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [cartCount, setCartCount] = useState<number>(0);
  const [isCartOpen, setCartOpen] = useState<boolean>(false);
  const [searchFilter, setSearchFilter] = useState<string>('');
  const [activeCategoryId, setActiveCategoryId] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);

  const refreshSession = async () => {
    const token = localStorage.getItem(BOOKBAZAAR_TOKEN_KEY);
    if (!token) {
      setUser(null);
      setCartCount(0);
      setLoading(false);
      return;
    }

    const { data, errors } = await fetchGraphQL<MeQueryResponse>(ME_QUERY);
    if (!errors && data) {
      setUser(data.me);
      const totalItems = data.getCart?.items.reduce(
        (acc: number, item: CartItemSnapshot) => acc + item.quantity, 
        0
      ) || 0;
      setCartCount(totalItems);
    } else {
      localStorage.removeItem(BOOKBAZAAR_TOKEN_KEY);
      setUser(null);
      setCartCount(0);
    }
    setLoading(false);
  };

  useEffect(() => {
    let isMounted = true;

    const initializeSessionLifecycle = async () => {
      await Promise.resolve();
      if (!isMounted) return;
      await refreshSession();
    };

    initializeSessionLifecycle();

    return () => {
      isMounted = false;
    };
  }, []);

  const logout = () => {
    localStorage.removeItem(BOOKBAZAAR_TOKEN_KEY);
    setUser(null);
    setCartCount(0);
    setCartOpen(false);
    window.location.reload();
  };

  return (
    <AppContext.Provider
      value={{
        user,
        cartCount,
        isCartOpen,
        searchFilter,
        activeCategoryId,
        loading,
        setSearchFilter,
        setActiveCategoryId,
        setCartOpen,
        refreshSession,
        logout,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be evaluated within an AppProvider wrapper shell.');
  return context;
}