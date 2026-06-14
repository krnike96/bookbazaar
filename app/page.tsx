'use client';

import React from 'react';
import Header from './components/Header';
import Hero from './components/Hero';
import BookGrid from './components/BookGrid';
import CartDrawer from './components/CartDrawer';

export default function HomeDashboardLayout() {
  return (
    <div className="min-h-screen flex flex-col bg-bg-main text-text-primary selection:bg-accent-cta selection:text-white">
      {/* Universal Sticky Top-bar Navigation */}
      <Header />

      {/* Dynamic Typography Canvas Hero banner */}
      <Hero />

      {/* Main Product Shelf & Catalog Framework Content Section */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-12 md:py-16">
        <BookGrid />
      </main>

      {/* Hidden Slide-out Cart Transaction interface drawer */}
      <CartDrawer />
    </div>
  );
}