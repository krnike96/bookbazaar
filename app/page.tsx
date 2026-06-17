'use client';

import React from 'react';
import Hero from './components/Hero';
import BookGrid from './components/BookGrid';

export default function HomeDashboardLayout() {
  return (
    <div className="min-h-screen flex flex-col bg-bg-main text-text-primary selection:bg-accent-cta selection:text-white">
      <Hero />
      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-12 md:py-16">
        <BookGrid />
      </main>
    </div>
  );
}