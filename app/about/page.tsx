// app/about/page.tsx
import Link from 'next/link';

export const metadata = {
  title: 'about // book bazaar',
  description: 'the manifesto behind the curated literary catalog.',
};

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-bg-main text-text-primary selection:bg-accent-cta selection:text-white">
      {/* Main container matches home page: max-w-7xl, px-6, py-12 md:py-16 */}
      <main className="max-w-7xl w-full mx-auto px-6 py-12 md:py-16">
        {/* Breadcrumb */}
        <div className="mb-16 select-none">
          <Link
            href="/"
            className="font-mono text-[0.85rem] text-text-muted hover:text-text-primary transition-editorial"
          >
            ← return to catalog ledger
          </Link>
        </div>

        {/* Content constrained to max-w-3xl for readability, left-aligned */}
        <div className="max-w-3xl">
          {/* Hero typography */}
          <header className="space-y-4 mb-16">
            <h1 className="font-serif text-4xl md:text-5xl lg:text-6xl font-normal tracking-tight leading-[1.1]">
              a sanctuary for <br />
              <span className="italic text-text-muted">printed thought.</span>
            </h1>
            <p className="font-serif text-[1.1rem] md:text-[1.25rem] text-text-muted leading-relaxed">
              book bazaar is an independent, anti‑shadow typographical ledger — a
              quiet space for timeless literature, poetry, and archival philosophy.
            </p>
          </header>

          {/* Manifesto sections */}
          <div className="space-y-12 border-t border-border-subtle pt-12">
            <section className="space-y-4">
              <h2 className="font-mono text-[0.75rem] uppercase tracking-wider text-text-muted">
                origin // mission
              </h2>
              <p className="font-serif text-[1.05rem] leading-relaxed">
                Founded in 2026, book bazaar emerged from a desire to curate
                literature that outlasts trends. We believe in the permanence of
                the printed word — each title is chosen not for its marketability,
                but for its capacity to endure, challenge, and illuminate.
              </p>
            </section>

            <section className="space-y-4">
              <h2 className="font-mono text-[0.75rem] uppercase tracking-wider text-text-muted">
                curatorial ethos
              </h2>
              <p className="font-serif text-[1.05rem] leading-relaxed">
                Our catalog spans centuries and continents: from the gothic
                reveries of Mary Shelley to the existential labyrinths of Kafka,
                from Austen’s social tapestries to the speculative futures of
                Le Guin. Every edition is presented without algorithmic noise —
                just the text, the author, and you.
              </p>
            </section>

            <section className="space-y-4">
              <h2 className="font-mono text-[0.75rem] uppercase tracking-wider text-text-muted">
                design philosophy
              </h2>
              <p className="font-serif text-[1.05rem] leading-relaxed">
                The interface is intentionally austere: no shadows, no rounded
                corners, only careful whitespace and thin structural lines. This
                is a reading room, not a marketplace. Typography leads; commerce
                follows.
              </p>
            </section>

            <section className="space-y-4">
              <h2 className="font-mono text-[0.75rem] uppercase tracking-wider text-text-muted">
                curator’s note
              </h2>
              <p className="font-serif text-[1.05rem] leading-relaxed">
                Every book here has passed through my hands. I read, I select, I
                present. You are invited to explore, to disagree, to discover.
                <br />
                <span className="block mt-4 text-text-muted text-[0.95rem] font-mono">
                  — e. m., keeper of the stacks
                </span>
              </p>
            </section>
          </div>

          {/* Footer back link */}
          <div className="mt-20 pt-8 border-t border-border-subtle text-center">
            <Link
              href="/"
              className="font-mono text-[0.85rem] text-text-muted hover:text-accent-cta transition-editorial"
            >
              ⟵ return to the shelves
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}