'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useApp } from '../lib/AppContext';

// Routes where the search input should be hidden
const HIDE_SEARCH_ROUTES = ['/about', '/checkout', '/orders', '/login', '/signup'];

export default function Header() {
  const { user, logout, cartCount, setCartOpen, searchFilter, setSearchFilter } = useApp();
  const pathname = usePathname();
  const showSearch = !HIDE_SEARCH_ROUTES.includes(pathname);

  return (
    <header className="w-full h-[60px] bg-bg-main border-b border-border-subtle flex items-center justify-between px-6 z-40 sticky top-0">
      {/* Left Section: Logo */}
      <div className="flex items-center">
        <Link href="/" className="font-mono text-[0.85rem] tracking-tight font-medium text-text-primary hover:text-accent-cta transition-editorial select-none">
          book bazaar //
        </Link>
      </div>

      {/* Center Section: Navigation links */}
      <nav className="hidden md:flex items-center space-x-8">
        <Link href="/" className="font-mono text-[0.85rem] text-text-primary hover:text-accent-cta transition-editorial">
          books
        </Link>
        <Link href="/about" className="font-mono text-[0.85rem] text-text-primary hover:text-accent-cta transition-editorial">
          about
        </Link>
        {user && (
          <Link href="/orders" className="font-mono text-[0.85rem] text-text-primary hover:text-accent-cta transition-editorial">
            orders
          </Link>
        )}
      </nav>

      {/* Right Section: Search (conditional), Cart, Auth */}
      <div className="flex items-center space-x-6">
        {showSearch && (
          <div className="flex items-center space-x-2 border-b border-transparent focus-within:border-text-primary transition-editorial py-0.5">
            <svg className="w-3.5 h-3.5 text-text-muted" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="square" strokeLinejoin="miter" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              placeholder="search catalog..."
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              className="bg-transparent font-mono text-[0.85rem] text-text-primary placeholder:text-text-muted w-24 md:w-40 transition-all duration-150 outline-none"
            />
          </div>
        )}

        {/* Cart button */}
        <button
          onClick={() => setCartOpen(true)}
          className="font-mono text-[0.85rem] text-text-primary hover:text-accent-cta transition-editorial flex items-center space-x-1 py-1 px-2 border border-transparent pointer-events-auto cursor-pointer bg-transparent outline-none"
        >
          <span>cart</span>
          <span className="text-text-muted">({cartCount})</span>
        </button>

        {/* Auth */}
        <div className="font-mono text-[0.85rem] select-none">
          {user ? (
            <div className="flex items-center space-x-2 text-text-muted">
              <span className="text-text-primary hover:text-accent-cta cursor-pointer truncate max-w-[100px] md:max-w-none">
                {user.name.toLowerCase()}
              </span>
              <span>//</span>
              <button
                onClick={logout}
                className="text-text-primary hover:text-accent-cta cursor-pointer bg-transparent border-none p-0 outline-none"
              >
                logout
              </button>
            </div>
          ) : (
            <Link href="/login" className="text-text-primary hover:text-accent-cta transition-editorial">
              login //
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}