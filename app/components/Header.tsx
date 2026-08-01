// app/components/Header.tsx
'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useApp } from '../lib/AppContext';
import { ROUTES } from '../lib/constants';

export default function Header() {
  const { user, logout, cartCount, setCartOpen, searchFilter, setSearchFilter } = useApp();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const pathname = usePathname();

  const toggleMenu = () => setIsMobileMenuOpen((prev) => !prev);
  const closeMenu = () => setIsMobileMenuOpen(false);

  const isAdmin = user?.role === 'ADMIN';

  return (
    <>
      <header className="w-full h-[60px] bg-bg-main border-b border-border-subtle flex items-center justify-between px-4 sm:px-6 z-40 sticky top-0">
        {/* Left: Logo */}
        <div className="flex items-center">
          <Link href={ROUTES.HOME} className="font-mono text-[0.85rem] tracking-tight font-medium text-text-primary hover:text-accent-cta transition-editorial select-none">
            book bazaar //
          </Link>
        </div>

        {/* Center: Desktop Navigation */}
        <nav className="hidden lg:flex items-center space-x-6 xl:space-x-8">
          <Link href={ROUTES.HOME} className="font-mono text-[0.85rem] text-text-primary hover:text-accent-cta transition-editorial">
            home
          </Link>
          <Link href={ROUTES.ABOUT} className="font-mono text-[0.85rem] text-text-primary hover:text-accent-cta transition-editorial">
            about
          </Link>
          {isAdmin && (
            <>
              <Link href={ROUTES.ADMIN} className="font-mono text-[0.85rem] text-text-primary hover:text-accent-cta transition-editorial">
                dashboard
              </Link>
              <Link href={ROUTES.ADMIN_BOOKS} className="font-mono text-[0.85rem] text-text-primary hover:text-accent-cta transition-editorial">
                books
              </Link>
              <Link href={ROUTES.ADMIN_ORDERS} className="font-mono text-[0.85rem] text-text-primary hover:text-accent-cta transition-editorial">
                orders
              </Link>
              <Link href={ROUTES.ADMIN_USERS} className="font-mono text-[0.85rem] text-text-primary hover:text-accent-cta transition-editorial">
                users
              </Link>
              <Link href={ROUTES.ADMIN_CATEGORIES} className="font-mono text-[0.85rem] text-text-primary hover:text-accent-cta transition-editorial">
                categories
              </Link>
            </>
          )}
          {!isAdmin && (
            <button
              onClick={() => setCartOpen(true)}
              className="font-mono text-[0.85rem] text-text-primary hover:text-accent-cta transition-editorial flex items-center space-x-1"
            >
              <span>cart</span>
              <span className="text-text-muted">({cartCount})</span>
            </button>
          )}
        </nav>

        {/* Right: Search, Auth, Hamburger */}
        <div className="flex items-center space-x-3 sm:space-x-4 lg:space-x-6">
          {/* Search – only visible on home page */}
          {pathname === '/' && (
            <div className="flex items-center space-x-2 border-b border-transparent focus-within:border-text-primary transition-editorial py-0.5">
              <svg className="w-3.5 h-3.5 text-text-muted" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="square" strokeLinejoin="miter" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                type="text"
                placeholder="search catalog..."
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                className="bg-transparent font-mono text-[0.85rem] text-text-primary placeholder:text-text-muted w-20 sm:w-28 md:w-36 lg:w-40 transition-all duration-150 outline-none"
              />
            </div>
          )}

          {/* Auth (desktop) */}
          <div className="hidden sm:block font-mono text-[0.85rem] select-none">
            {user ? (
              <div className="flex items-center space-x-2 text-text-muted">
                <Link
                  href={ROUTES.PROFILE}
                  className="text-text-primary hover:text-accent-cta transition-editorial truncate max-w-[80px] md:max-w-none"
                >
                  {user.name.toLowerCase()}
                </Link>
                <span>//</span>
                <button
                  onClick={logout}
                  className="text-text-primary hover:text-accent-cta cursor-pointer bg-transparent border-none p-0 outline-none"
                >
                  logout
                </button>
              </div>
            ) : (
              <Link href={ROUTES.LOGIN} className="text-text-primary hover:text-accent-cta transition-editorial">
                login //
              </Link>
            )}
          </div>

          {/* Hamburger */}
          <button
            onClick={toggleMenu}
            className="block lg:hidden text-text-primary focus:outline-none"
            aria-label="Toggle menu"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="square" strokeLinejoin="miter" d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
        </div>
      </header>

      {/* Mobile Menu Overlay */}
      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/20 backdrop-blur-sm transition-opacity"
          onClick={closeMenu}
        />
      )}

      {/* Mobile Drawer */}
      <div
        className={`fixed top-0 right-0 h-full w-[280px] bg-bg-main border-l border-border-subtle z-50 transform transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          isMobileMenuOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="flex flex-col h-full p-6 space-y-6">
          <button
            onClick={closeMenu}
            className="self-end font-mono text-[0.85rem] text-text-muted hover:text-text-primary transition-editorial flex items-center space-x-2"
          >
            <span>close</span>
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="square" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>

          <nav className="flex flex-col space-y-6 text-[1rem]">
            <Link href={ROUTES.HOME} onClick={closeMenu} className="font-mono text-text-primary hover:text-accent-cta transition-editorial">
              books
            </Link>
            <Link href={ROUTES.ABOUT} onClick={closeMenu} className="font-mono text-text-primary hover:text-accent-cta transition-editorial">
              about
            </Link>
            {user && (
              <Link href={ROUTES.PROFILE} onClick={closeMenu} className="font-mono text-text-primary hover:text-accent-cta transition-editorial">
                profile
              </Link>
            )}
            {isAdmin && (
              <>
                <Link href={ROUTES.ADMIN} onClick={closeMenu} className="font-mono text-text-primary hover:text-accent-cta transition-editorial">
                  dashboard
                </Link>
                <Link href={ROUTES.ADMIN_BOOKS} onClick={closeMenu} className="font-mono text-text-primary hover:text-accent-cta transition-editorial">
                  admin books
                </Link>
                <Link href={ROUTES.ADMIN_ORDERS} onClick={closeMenu} className="font-mono text-text-primary hover:text-accent-cta transition-editorial">
                  admin orders
                </Link>
                <Link href={ROUTES.ADMIN_USERS} onClick={closeMenu} className="font-mono text-text-primary hover:text-accent-cta transition-editorial">
                  admin users
                </Link>
                <Link href={ROUTES.ADMIN_CATEGORIES} onClick={closeMenu} className="font-mono text-text-primary hover:text-accent-cta transition-editorial">
                  admin categories
                </Link>
              </>
            )}
            {!isAdmin && (
              <button
                onClick={() => {
                  setCartOpen(true);
                  closeMenu();
                }}
                className="font-mono text-text-primary hover:text-accent-cta transition-editorial text-left"
              >
                cart ({cartCount})
              </button>
            )}
            <hr className="border-border-subtle" />
            {user ? (
              <div className="flex flex-col space-y-4">
                <span className="font-mono text-text-muted">{user.name.toLowerCase()}</span>
                <button
                  onClick={() => {
                    logout();
                    closeMenu();
                  }}
                  className="font-mono text-text-primary hover:text-accent-cta transition-editorial text-left"
                >
                  logout
                </button>
              </div>
            ) : (
              <Link href={ROUTES.LOGIN} onClick={closeMenu} className="font-mono text-text-primary hover:text-accent-cta transition-editorial">
                login //
              </Link>
            )}
          </nav>
        </div>
      </div>
    </>
  );
}