'use client';

import React from 'react';
import Link from 'next/link';
import { useApp } from '../lib/AppContext';

export default function Header() {
  const { cartCount, setCartOpen, searchFilter, setSearchFilter } = useApp();

  return (
    <header className="w-full h-[60px] bg-bg-main border-b border-border-subtle flex items-center justify-between px-6 z-40 sticky top-0">
      {/* Left Section: Lowercase Monospace Logo */}
      <div className="flex items-center">
        <Link href="/" className="font-mono text-[0.85rem] tracking-tight font-medium text-text-primary hover:text-accent-cta transition-editorial select-none">
          book bazaar //
        </Link>
      </div>

      {/* Center Section: Stacked links */}
      <nav className="hidden md:flex items-center space-x-8">
        <Link href="/" className="font-mono text-[0.85rem] text-text-primary hover:text-accent-cta transition-editorial">
          books
        </Link>
        <Link href="#journals" className="font-mono text-[0.85rem] text-text-muted hover:text-accent-cta transition-editorial">
          journals
        </Link>
        <Link href="#about" className="font-mono text-[0.85rem] text-text-muted hover:text-accent-cta transition-editorial">
          about
        </Link>
      </nav>

      {/* Right Section: Borderless Search Terminal & Live Cart Counter */}
      <div className="flex items-center space-x-6">
        <div className="flex items-center space-x-2 border-b border-transparent focus-within:border-text-primary transition-editorial py-0.5">
          {/* Sharp Search Vector Icon */}
          <svg className="w-3.5 h-3.5 text-text-muted" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinecap="square" strokeLinejoin="miter" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            placeholder="search catalog..."
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            className="bg-transparent font-mono text-[0.85rem] text-text-primary placeholder:text-text-muted w-28 md:w-40 transition-all duration-150"
          />
        </div>

        <button
          onClick={() => setCartOpen(true)}
          className="font-mono text-[0.85rem] text-text-primary hover:text-accent-cta transition-editorial flex items-center space-x-1 py-1 px-2 border border-transparent hover:border-text-primary pointer-events-auto cursor-pointer"
        >
          <span>cart</span>
          <span className="text-text-muted">({cartCount})</span>
        </button>
      </div>
    </header>
  );
}