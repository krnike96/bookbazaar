'use client';

import React from 'react';

export default function Hero() {
  return (
    <section className="w-full min-h-[30vh] md:min-h-[35vh] flex flex-col justify-center px-6 md:px-16 border-b border-border-subtle bg-bg-main select-none">
      <div className="max-w-4xl py-8 md:py-12 lg:py-16">
        <h1 className="font-serif text-2xl sm:text-3xl md:text-5xl lg:text-6xl font-normal leading-[1.15] text-text-primary tracking-tight">
          curated literature <br />
          <span className="italic font-normal text-text-muted">for the modern mind.</span>
        </h1>
        <p className="font-serif text-[0.95rem] sm:text-[1rem] md:text-[1.15rem] text-text-muted mt-4 sm:mt-6 max-w-xl leading-relaxed">
          an anti-shadow typographical ledger of timeless print, poetry, and archival philosophy.
        </p>
      </div>
    </section>
  );
}