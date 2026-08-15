/** Persistent footer, present on every route (decision 0007 §10 / rule 9b)
 * -- a colophon line, not a generic "made with" footer, matching this
 * identity's "document, not dashboard" personality. */
export function Footer() {
  return (
    <footer className="border-t border-border bg-background">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 font-mono text-xs text-muted-foreground md:flex-row md:items-center md:justify-between">
        <p>
          <a
            href="https://github.com/ethanverper/public-company-market-sizing-benchmark"
            target="_blank"
            rel="noreferrer"
            className="hover:text-foreground transition-colors"
          >
            Built by Ethan Verduzco
          </a>
          {' — '}public-company-market-sizing-benchmark
        </p>
        <p>
          Sources: SEC EDGAR/XBRL company facts &amp; frames API · BLS QCEW · U.S. Census Bureau Economic Census.
          Not investment, deal, or valuation advice.
        </p>
      </div>
    </footer>
  )
}
