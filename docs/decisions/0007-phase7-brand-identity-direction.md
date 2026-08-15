# 0007. Phase 7 brand identity direction

Date: 2026-08-15
Status: accepted

## Context

Phases 1-6 are done: real Airflow-orchestrated collectors (SEC EDGAR/XBRL,
BLS/Census), dbt marts through a verified benchmarking-and-TAM-confidence
layer (decision 0006), all live-verified against real Snowflake data for
SIC 7372 (Software Publishers). No frontend exists yet — Phase 8
(`business-intelligence`) builds the dashboard next. This decision sets the
identity direction Phase 8 builds against, per `docs/project-standards.md`
rule 4 ("for a project's first significant UI build... `brand-creative`
sets direction before `developer`/`business-intelligence` implements it").

**The open question this phase exists to resolve** (`docs/roadmap.md`'s own
Phase 7 entry): the roadmap floats "an institutional-finance register likely
fits... similar to `factor-attribution-lens`'s Goldman/JPM/Chase research,"
but explicitly leaves this as this agent's own call, live-audited, not
assumed. Two real, different reference tiers are genuinely in play, and this
project sits at the intersection of both rather than cleanly in either:

1. This tool's **output** mimics a real MBB deliverable (decision 0002's
   Pyramid Principle structure: governing thought, action-titled sections,
   MECE appendix).
2. This tool's **function** replaces a real commercial product category —
   PitchBook, S&P Capital IQ, Preqin — reconstructing their market-sizing-
   and-comps workflow from free public data (SEC EDGAR/XBRL + BLS/Census).

Both were researched live before deciding (see below), rather than assumed
from the institutional-finance precedent `factor-attribution-lens` already
established. **Reusing that register wholesale here was rejected up front**
for a concrete reason, not just to be different: this project is not a
finance/banking product the way Factor Lens is (CAPM/Fama-French/Markowitz,
retail-investor/RIA-facing) — it's a consulting-research tool whose subject
happens to be public-company financials. Importing Goldman/JPM's register
would borrow prestige-finance signaling this product hasn't earned and
doesn't need, and would genericize the portfolio (two projects reading as
the same firm) rather than differentiate it.

## Research — real products actually browsed live

### Tier 1 — MBB firm deliverables (the output register)

1. **mckinsey.com** (`/capabilities/strategy-and-corporate-finance/our-insights`,
   live, `getComputedStyle`-inspected). H1 set in **`Bower`** — a bespoke,
   commissioned serif (falls back to Georgia/Times), weight **300**, 52px,
   pure black on white. Body copy in **`McKinsey Sans`**, also bespoke,
   weight 400, `rgb(51,51,51)` (near-black, not pure black). The
   insights-index listing (confirmed via `get_page_text`) uses a real,
   repeated editorial convention: a **category/type eyebrow** ("Article -
   McKinsey Quarterly," "Interview," "Podcast - Inside the Strategy Room"),
   then the headline, then a dated one-sentence teaser truncated with an
   ellipsis — not a card with a thumbnail-plus-title, a text-forward
   editorial-index pattern. **What's borrowed**: the eyebrow-plus-headline-
   plus-dated-teaser convention for any listing of dated content (this
   project doesn't have a blog, but the same shape fits a query-result
   header: `SIC 7372 · SOFTWARE PUBLISHERS` eyebrow, then the governing
   thought as the "headline").
2. **bcg.com** (`/publications` — actually resolves to "Featured Insights and
   Perspectives from BCG," live, `getComputedStyle`-inspected). H1 set in
   **`henderson-bcg-serif`** (falls back to Palatino/Garamond/Georgia),
   weight **300**, 68px, `rgb(12,43,21)` — a deep forest green used as body
   *text* color, not just an accent. Intro paragraph in **`henderson-bcg-
   sans`**, 20px, with the first clause bolded (`<strong>The latest
   insights, ideas, and perspectives from BCG.</strong> Explore a
   cross-section...`) — a real, repeatable device: lead with a bolded
   topic sentence, let the rest of the sentence run in regular weight, no
   separate "Lead" label needed. The listing below repeats McKinsey's own
   eyebrow/type/date/teaser shape almost exactly (`ARTIFICIAL INTELLIGENCE`
   / `ARTICLE` / `AUGUST 14, 2026` / headline / teaser), confirming this is
   a genuine MBB-wide convention, not one firm's idiosyncrasy.
   Category tags render as **dark, semi-transparent pill badges overlaid
   directly on each card's hero image** — a real, live pattern worth noting
   even though this project's own content is data, not photography.

**The consistent, real MBB pattern**: bespoke commissioned type (a fourth
confirmed data point, joining Mercury/Goldman/JPM from `factor-attribution-
lens`'s own research — genuinely a three-for-three-now-four-for-four
finding, not a fluke), light/restrained display weight (300, even lighter
than the 480-510 Stripe/Linear/Mercury band and the 400 Goldman/JPM band
`factor-attribution-lens` found), a light (never dark-mode) canvas, one
firm-specific accent used as body-text color as much as UI chrome (McKinsey
blue links, BCG forest-green body type), and a real, repeated eyebrow/type/
date/teaser editorial-index convention across both firms independently.
**Bain.com and S&P Capital IQ Pro's own login-walled product were both
attempted and are honestly excluded**: Bain sits behind a Cloudflare bot
challenge this session correctly did not attempt to solve (bypassing
CAPTCHAs is a hard prohibition, not a research inconvenience to work
around), and Capital IQ Pro's actual product UI is authentication-walled —
same honest-access limitation `factor-attribution-lens`'s decision 0020
already disclosed for Bloomberg/Marquee/JPM's internal desk tooling. Two
independently-confirmed MBB firms (McKinsey, BCG) is the same citation
depth `factor-attribution-lens` (3) and `cross-cloud-spend-trace` (4) used,
not a shortfall.

### Tier 2 — the actual comps/market-intelligence product category

3. **pitchbook.com** (marketing site, live, `getComputedStyle`-inspected,
   plus the site's own embedded real product screenshot). Marketing hero:
   dark navy canvas, H1 in **`Roboto Serif`** (a real, live Google-fonts
   family, weight 400, 52px, white) — notably *not* bespoke, a real,
   concrete counter-data-point to the MBB pattern above; one desaturated
   **orange** CTA accent (the email-capture input border, the "Request a
   free trial" button) against the dark navy. **The embedded product
   screenshot is the more load-bearing finding**: PitchBook's actual
   in-product UI is a **light, cream/tan-toned top chrome bar** (not dark)
   with the navy quill-mark logo, a navy tabbed sub-nav (`Private Markets /
   Public Equity / Funds / Credit`), and a dense body of small stat cards
   (`Companies / Investors / Deals / Exits`) plus a compact "Latest Global
   Private Market News" panel and a small bar chart ("Cash Flow Forecasting
   Tools") — tight type, thin borders, no large decorative chrome. **What's
   borrowed**: the real, confirmed fact that a genuine comps/deal-data
   product's *marketing* register (dark, gradient-adjacent, gated
   email-capture) and its *actual product* register (light, dense, small
   type, navy-on-cream) are two different things — this project should draw
   density/table conventions from the product register, not the marketing
   hero, since it's building a tool, not a lead-gen landing page.
4. **preqin.com** (marketing homepage, live, `getComputedStyle`-inspected).
   H1 in **`Work Sans`** (a real, live, non-bespoke Google font), weight
   **600**, 54px, white on an indigo-to-magenta gradient hero with a
   geometric diamond/prism motif and concentric rings. Bolder and more
   conventionally "big-tech SaaS marketing" than either MBB or PitchBook —
   a real, useful negative data point: **this is the one register
   deliberately not borrowed**, flagged explicitly rather than silently
   skipped. Preqin's gradient-hero, saturated-magenta register reads as
   generic enterprise-SaaS marketing, not as "precise research tool" — the
   opposite of what decision 0006's confidence-tier/range-honesty machinery
   needs to visually carry.
5. **S&P Capital IQ Pro** (`capitaliq.spglobal.com`) — resolves directly to
   an authenticated application shell (S&P's red brand line visible before
   the login redirect), no public marketing/product-tour page reachable in
   this session. Honestly excluded from the research base rather than
   reasoned about from training-data memory, per this agent's own standing
   mandate (the same discipline `factor-attribution-lens` applied to
   Bloomberg Terminal).

## Decision

### 1. The reference-tier call: a blend, weighted toward the MBB deliverable register, with the comps-product register borrowed only where the content is genuinely dense/tabular

**Not institutional-finance (Goldman/JPM/Chase)** — that register is
`factor-attribution-lens`'s, earned by an actual finance product (retail
CAPM/factor exposure). Reusing it here would genericize the portfolio and
signal a false register (this tool is not a bank-facing product).

**Not the comps-terminal register wholesale either** (PitchBook's navy
chrome, Preqin's gradient marketing, or an imagined Bloomberg-black) —
because this project's real differentiator, per decision 0002/0006, is that
it's **honest about its own limits in a way a paid product has no
commercial incentive to be** (a $12,000-$70,000/year PitchBook seat or a
$12,000-$30,000/user/year Capital IQ Pro seat[^pricing] doesn't lead with
"only 3% of the known filer universe was actually resolved this run" the
way `mart_tam_estimate.confidence_tier` does). A pure product-terminal
register would visually oversell precision this project's own data
explicitly doesn't have.

**The call**: lead with the **MBB deliverable register** (light canvas,
restrained/light display type, an editorial eyebrow-headline-teaser
convention, one firm-specific accent used as much for text as chrome) as
the identity's base personality, since the *output* this tool actually
produces is a Pyramid-Principle deliverable a visitor reads start to
finish — and borrow the **comps-product register's density conventions**
(tight tabular type, compact stat cards, thin borders, no decorative
chrome) specifically and only for the one section where the content is
genuinely a data terminal, not a memo: the peer-benchmarking table itself
(decision 0006's `mart_comp_peer_benchmark`). This is a real, stated
per-section density split, not an average of two moods — see §7's density
table.

[^pricing]: PitchBook: $12,000-$70,000/year depending on team size (solo
seats $12,000-$20,000/year, enterprise teams $45,000-$70,000+/year, custom
quotes only). S&P Capital IQ Pro: $12,000-$30,000/user/year. Sourced live
2026-08-15 via aggregated buyer-pricing research (itqlick.com, vendr.com,
easyvc.ai) — no official public price list exists from either vendor, so
these are third-party-reported ranges, disclosed as such, not vendor-quoted
figures.

**A real, stated differentiator from both prior finance/technology
projects**: this project **opens light-mode by default**, not dark. Both
`factor-attribution-lens` (graphite-navy) and `cross-cloud-spend-trace`
(near-black zinc) default dark, because both read as instruments an
engineer/analyst monitors continuously. This project reads as a **document
a visitor reads** — the actual McKinsey/BCG pages studied above are
light-canvas-only, and a deliverable's own honesty machinery (a range
bracket, a footnoted confidence tier) reads more like an audited document
on paper than a live-monitoring dashboard. Dark mode is still fully built
(rule 6C requires dual-mode, never light-only) but is the secondary, not
the identity-defining, mode.

### 2. Naming and wordmark treatment

The project's real name, **`public-company-market-sizing-benchmark`**,
stays exactly as scoped (decision 0001) — per Ethan's 2026-08-13 naming
standard, the full descriptive slug is deliberate, not something to smooth
away into a shorter invented brand name.

**Primary lockup — an MBB cover-slate treatment**, borrowing the eyebrow-
over-headline device confirmed live on both McKinsey (`Strategy & Corporate
Finance` eyebrow above `Insights`) and BCG (`INTERNATIONAL BUSINESS` /
`ARTICLE` eyebrow above each headline):

```
PUBLIC COMPANY                     <- small, tracked, mono/uppercase,
                                       muted ink — the scope qualifier
Market Sizing & Benchmark          <- large, Source Serif 4, weight 400,
                                       full-contrast ink — the actual mark
```

Rendered as a two-line stack: `PUBLIC COMPANY` in IBM Plex Mono, uppercase,
letter-spaced, reduced size, muted foreground — read as a classification
stamp the way a real research memo's cover page states its scope before
the title — immediately followed by `Market Sizing & Benchmark` in Source
Serif 4 at full size and contrast. No icon/glyph mark on the primary
lockup — matching what both McKinsey and BCG actually do (their nav marks
are wordmark-only; neither commissioned an abstract logo glyph for their
insights index), and consistent with this identity's own "state the range,
never invent a symbol for its own sake" personality (§6).

**Why this, not the obvious alternative**: the obvious alternative is
compressing the full slug into a short invented brand name the way
`factor-lens`/`spend-lens` did before Ethan's own 2026-08-13 correction —
exactly the instinct that naming standard exists to push back on. The
cover-slate treatment keeps the real, full, descriptive name intact and
makes its own two real halves (the subject, "public company," and the
method, "market sizing & benchmark") do real information-architecture work
instead of hiding them behind a compressed nickname.

**Shortened spoken/display form**: **"Market Sizing & Benchmark"** — used
in running prose, the browser tab title, and anywhere the full technical
slug would be clunky ("Market Sizing & Benchmark flags this estimate as
low-confidence, not a system error"). This is not an invented nickname; it
is decision 0002's own root-question phrase ("the defensible market-
sizing-and-benchmarking answer"), shortened, not a new coinage. The
full `public-company-market-sizing-benchmark` slug is reserved for the
masthead's cover-slate (above) and the footer/credits line, mirroring
`cross-cloud-spend-trace`'s own precedent of reserving its full path
lockup for exactly those two places.

**The signature device — the range bracket.** Decision 0002 section 2's
standing rule ("TAM is always reported as a range, never a bare point
figure") and decision 0006's `tam_low`/`tam_high` mechanism are this
project's real, load-bearing differentiator — so the identity's one
recurring visual device is a literal **bracket**, `[ low — high ]`, used
everywhere a range (not a point) is the honest answer:

- The TAM headline: `[ $2.1B — $276.2B ]`, not `$2.1B` or `~$139B`
  (a false-midpoint average of the two lenses would be exactly the invented
  precision decision 0006 explicitly rejected).
- The peer P25-P75 range on any benchmarking metric.
- A small bracket motif flanking the confidence-tier chip itself (`[ low
  confidence ]`) — visually declaring "this is a documented, bounded
  claim," not a badge of approval.

This mirrors the same discipline `factor-attribution-lens`'s aperture mark
and `cross-cloud-spend-trace`'s `TracePath` established — a mark that
*performs* the product's own mechanism rather than decorating it. See §5
for the motion behavior built around it.

### 3. Color story

**Light mode (default)** — a cool, neutral off-white base, not the warm
cream/paper family `design-taste-frontend`'s own premium-consumer palette
ban flags (that ban targets artisan/DTC-brand cream+brass palettes
specifically; this is an institutional-document register, closer to what
McKinsey/BCG's own near-white canvases actually use, confirmed live above):

| Token | Light | Dark | Rationale |
|---|---|---|---|
| `--background` | `#F7F8FA` | `#0E1116` | Cool off-white "document" canvas (light default); near-black ink for the secondary dark mode |
| `--foreground` | `#12151B` | `#F2F1EC` | Near-black ink, not pure black/white either direction |
| `--accent` (primary) | `#1E3A5F` | `#7FA8D9` | Deep ink-navy — nods to PitchBook's own navy product chrome (Tier 2) without copying its literal hex; distinct from Factor Lens's amber-on-graphite and Spend Trace's cyan-on-black, so the three finance/consulting/technology projects don't visually blur into one portfolio "look" |
| `--caution` (confidence_tier = low) | `#A9642A` | `#D4915C` | Muted amber/gold — reserved *only* for `confidence_tier = low`, never decorative brand chrome (Factor Lens already owns amber as its brand accent; reusing it as this project's decorative color would be a real collision — here it is semantic-only) |
| `--assured` (confidence_tier = high) | `#2F5233` | `#7FA588` | Muted forest green, echoing BCG's own body-text green from the live research — reserved for `confidence_tier = high`; **currently never fires on this project's real live data** (every SIC 7372 fiscal year checked lands `low`, per decision 0006) — flagged here explicitly so `business-intelligence` doesn't treat an untested code path as unimportant |

**Quartile scale — deliberately single-hue and sequential, not diverging
red-to-green.** This is the one color decision most directly answering the
"honesty machinery" requirement: decision 0006 §2 states plainly that
`quartile_position` is "a purely statistical placement... never a
'better/worse' label" and that baking a directional judgment into the
label "would conflict with this agent's own standing 'interpretation,
never prescription' mandate applied to a data layer." **A traffic-light
red/green quartile chip would silently contradict that data-layer decision
at the visual layer** — exactly the kind of overconfident visual register
the task brief warns against. The fix: `top_quartile` through
`bottom_quartile` render as four steps of **intensity on the single accent
navy hue**, lightest to darkest, never a hue change:

```
bottom_quartile   below_median   above_median   top_quartile
   #DCE4EE          #AFC2D9         #5C7FA6        #1E3A5F
```

`is_peer_eligible = FALSE` rows (a shell filer, a stale filer) render in
flat neutral gray with a dashed border — visually distinct from any real
quartile shade, never a fifth "worst" color on the same scale.

**Coverage-interpretation bands** (`public_company_dominated` /
`meaningful_private_share` / `private_company_dominated` /
`no_lens2_data`) — these describe **data availability, not performance**,
so they render as plain neutral-ink icon-plus-label chips (a filled-circle/
half-circle/outline-circle/dash glyph set, per band), never colored at all.
This prevents a visitor from misreading "private-company-dominated" (a
factual statement about market structure) as a negative/red signal.

### 4. Typography system

**Source Serif 4** (display) **+ Public Sans** (body/UI) **+ IBM Plex
Mono** (all tabular/data figures).

This is Cowork OS's **first project to use a serif display face at all** —
worth stating plainly, since it's a real, deliberate departure from both
`factor-attribution-lens` (Space Grotesk) and `cross-cloud-spend-trace`
(Geist Sans), grounded directly in the live MBB research above (both
McKinsey's `Bower` and BCG's `henderson-bcg-serif` are light-weight
editorial serifs) rather than reached for by habit — `design-taste-
frontend`'s own serif-discipline rule requires exactly this kind of
justification before reaching for a serif, and an editorial-deliverable
register is one of the rule's explicitly named legitimate cases. Source
Serif 4 is used at **weight 400** for headlines (McKinsey/BCG both run
their bespoke serif at 300 — genuinely lighter than Source Serif 4's own
regular cut renders comfortably at display sizes, so 400 is the honest
equivalent restraint here, not a literal weight-300 copy of a font not
built for it). Neither `Fraunces` nor `Instrument_Serif` (both explicitly
banned as default choices) — a different, real, still-editorial-register
serif.

**Public Sans, not Inter** (Inter is discouraged as a default per
`design-taste-frontend`). Chosen for a real, citable reason beyond "it
looks clean": **Public Sans is the U.S. General Services Administration's
own open-source typeface**, built for USWDS (the federal government's
digital design system) — and this project's entire data backbone (SEC
EDGAR, BLS, Census) *is* federal government public data. Pairing the
government's own typeface with government-sourced data is a real,
non-arbitrary connection, not an aesthetic coincidence — a stronger
rationale than either prior project's body-face choice needed to make.

**IBM Plex Mono** for every tabular/numeric figure — dollar amounts
(`$2,146,684,000`), ratios (`48.99%`), peer counts (`n=2`), SIC/NAICS
codes, `sample_coverage_ratio` (`0.03`), fiscal years. A different mono
face from both `factor-attribution-lens` (JetBrains Mono) and `cross-
cloud-spend-trace` (Geist Mono), so a visitor moving between the three
projects doesn't read them as one undifferentiated system. Tabular
figures use `font-variant-numeric: tabular-nums` throughout so columns of
dollar amounts and ratios actually align, per the same discipline both
prior projects already established.

**Bespoke/commissioned type was considered and explicitly declined** — the
live research above found a fourth independent confirmation (McKinsey,
BCG, joining Mercury/Goldman/JPM) that real prestige-finance and
prestige-consulting brands commission their own type. Declined here for
the same reason `factor-attribution-lens`'s decision 0020 declined it: a
licensing/commissioning cost not justified relative to what it buys,
against a body/display pairing (Public Sans's own civic-data rationale,
Source Serif 4's genuine editorial register) that already closes most of
the gap without that cost.

**shadcn-ui skill note**: the `shadcn-ui` skill named in this agent's own
mandate (`docs/project-standards.md` rule 4) is not installed under that
name in this environment (`Skill` returned "Unknown skill: shadcn-ui") —
flagged honestly rather than silently substituted, matching the standing
practice `cross-cloud-spend-trace`'s decision 0005 (and Factor Lens's own
decision 0018) used when a named skill wasn't available. This decision is
still grounded in shadcn/ui's real, documented component set from direct
knowledge of the library (`ui.shadcn.com`) — §8 below maps sections to real
primitives — but `business-intelligence` should re-check current shadcn
APIs against its own available tooling before implementing, the same
caveat Factor Lens's decision 0018 already logged for a shadcn CLI-preset
mismatch it hit directly.

### 5. Motion / microinteraction language

Per rule 11a, restraint means nothing decorative, not the absence of
interactivity. Weighted per `design-motion-principles`' own context
framework: this is closest to a **SaaS dashboard / productivity tool** in
shape (a visitor runs a query, reads a structured result, moves between
sections) — **Emil Kowalski primary** (fast, purposeful, nothing looping),
**Jakub Krehel secondary** (production polish on the handful of moments
that matter), **Jhey Tompkins selective** only for the landing screen's
one-time reveal, not the working sections. Implemented via GSAP (`gsap-
core`), consistent with both prior projects' tooling choice.

- **The signature move — the range bracket opening.** Wherever a
  `RangeBracket` renders (TAM headline, a peer P25-P75 range, the
  confidence-tier chip), the two bracket glyphs animate from closed
  (touching, `[]`) to their real open width on mount, `gsap.to()` on `x`
  transform aliases (not raw `left`/`width`), `ease: "power2.out"`,
  ~450ms, synced with a `gsap.to()` count-up on the low/high numbers
  finishing exactly as the brackets finish opening. This is not decorative
  — it *performs* decision 0002/0006's own standing rule (a range is
  reported, a point is never invented) rather than illustrating it in
  prose alone. Fires once per mount, never loops.
- **`ConfidenceChip` — a single "stamp" on mount, never repeating.** A
  restrained `scale: 0.92 -> 1` with `ease: "back.out(1.4)"` over ~200ms,
  reading like a document being stamped/certified once — motivated by
  feedback (marking the tier as a documented, audited value, not a
  decorative badge), not a repeating pulse.
- **`PeerDistributionStrip`** (the single-hue quartile visual, §3): the
  company's own marker slides into its real position along the strip on
  reveal (`x` tween, `ease: "power1.out"`, ~350ms) while the strip itself
  fills left-to-right once, `stroke-dashoffset`-style, matching the
  draw-in convention both prior projects already validated for chart
  reveals.
- **Standard interactive states everywhere** (rule 11a's actual floor,
  per Emil's "should this animate at all" frequency gate — hover/press
  states are triggered dozens of times a session, so they stay fast and
  quiet): button press (`scale: 0.98`), card hover lift
  (`y: -1px` + soft shadow), focus rings, skeleton loaders shaped like the
  real content they'll replace.
- **Section transitions**: a fast ~150ms cross-fade between the app's
  MECE-mirrored sections (Overview / Market Sizing / Competitive
  Benchmarking / Defensibility & Limitations / Learning / etc.) — per
  Emil's frequency gate, this is clicked often enough per session that it
  should be nearly unnoticeable, not a showcase moment.
- **`prefers-reduced-motion`** respected throughout via
  `gsap.matchMedia()`'s built-in reduced-motion condition (per `gsap-
  core`'s own documented pattern) — every animation above degrades to an
  instant state change, no exceptions.

### 6. Product personality

**`public-company-market-sizing-benchmark` should read like a real
analyst's working paper you can actually audit: paper-toned, serif-set,
and structurally incapable of showing a false point where the honest
answer is a range.** It borrows a comps-terminal's density only in the one
place the content is genuinely tabular (the peer-benchmarking table), and
never elsewhere — the rest of the product is a document a visitor reads,
not a screen they monitor. It is not a discount CapIQ knockoff (it never
pretends to have the coverage a $12,000-$70,000/year seat buys) and not a
sales deck (every chip, bracket, and quartile placement traces to a real,
documented rule in decisions 0002/0005/0006, never to a marketing
adjective).

### 7. Visually carrying decision 0006's honesty machinery — the concrete cross-reference

Named explicitly since the task brief calls this out as the section most
at risk of being undercut by an overconfident visual register:

| Decision 0006 mechanism | Visual treatment | Why this, not the obvious alternative |
|---|---|---|
| `tam_low` / `tam_high` (never a point estimate) | `RangeBracket`, §2/§5 | The obvious alternative — a single large stat-tile number — is exactly the false precision decision 0006's own consequences section warns against ("the range is a floor-to-ceiling bracket... not a 95%-CI-style statistical range"); a bracket forces the range to be the *only* renderable shape |
| `confidence_tier` (low/moderate/high) | `ConfidenceChip`, single-hue-per-tier, never a colored dot/traffic light | A green/amber/red traffic light would read as a health-check ("is this data OK?") when the real meaning is narrower and more specific ("this is a documented sample-coverage rule, re-computable, not a system status") |
| `quartile_position` (never better/worse) | Single-hue sequential navy scale, §3 | Diverging red-green would visually contradict decision 0006 §2's explicit "quartile labels stay judgment-free" design call at the exact layer that call was made to protect |
| `low_n_flag` / thin peer `n` (currently `n=1-2` on every real SIC 7372 year) | An always-visible `Callout` directly beside the peer table header, not a footnote — e.g. "This comparison reflects 2 companies, not a full peer set" | Per rule 15's own callout-vs-footnote test: a reader who skips this would form a *wrong* mental model of the table's authority, so it is comprehension-critical, not optional depth |
| `sample_coverage_ratio` (e.g. 0.03 for SIC 7372 FY2025) | Rendered as a plain stated fraction directly under the TAM headline (`3 of 100 known filers resolved`), IBM Plex Mono, muted — not hidden in Appendix A alone | Mirrors Goldman's own under-stat sourced-footnote convention `factor-attribution-lens`'s research found — a real institutional-disclosure device, borrowed here specifically because it fits, not because it was already validated once |
| `investigate_flag` (crosswalk/segment-mismatch edge cases) | A distinct high-contrast `Callout` variant (not the same visual weight as the routine low-`n` callout) | This is a data-quality *alarm*, not a routine disclosure — collapsing it into the same visual tier as the routine low-`n` note would bury a genuinely different severity of caveat |

No quartile chip, confidence chip, or coverage badge anywhere in this
system uses language implying investment guidance ("outperforming,"
"strong buy signal," "undervalued") — every label stays in decision 0006's
own vocabulary (`top_quartile`, `low confidence`, `private_company_
dominated`) exactly, since that vocabulary was itself a deliberate
"interpretation, never prescription" choice at the data layer this
identity has no basis to override.

### 8. Rule-14 landing/Overview screen spec

This project has no pre-loaded "sample portfolio" or "connected accounts"
the way `factor-attribution-lens`/`cross-cloud-spend-trace` do — it works
against whatever real industry code a visitor picks, computed live. The
equivalent hook, per the task brief's own suggestion: **open already
populated with SIC 7372's real, already-computed, hand-verified result**
(decisions 0005/0006's own spot-checked numbers), the same "no connect/no
wait" principle `cross-cloud-spend-trace` established for its own real
data, adapted to a tool that *can* run arbitrary queries (unlike Spend
Trace, which only ever has Ethan's own connected accounts).

All visible without scrolling or interacting, per rule 14:

1. **Mechanism statement** (one sentence, literal): *"Pick a SIC or NAICS
   code and get a defensible TAM range plus a peer-benchmarking table,
   computed live from SEC EDGAR/XBRL and BLS/Census data — no analyst seat
   required."*
2. **The one real input, named plainly**: a single constrained SIC/NAICS
   selector (rule 2 — dropdown/typeahead, never free text; rule 7's
   sourcing note lives directly beside it, since the selectable universe is
   `stg_edgar__sic_index`'s own curated, disclosed EDGAR SIC list, not
   exhaustive). One input is a genuine, worth-stating simplicity advantage
   over both prior projects' multi-field forms.
3. **Core-concepts row (exactly 3 chips)** — deliberately mirrors decision
   0002's own MECE issue tree 1:1, not an invented marketing category list:
   **Market Sizing** (the two-lens TAM build) · **Competitive
   Benchmarking** (peer quartiles) · **Defensibility & Limitations** (the
   confidence tier and coverage ratio). Three chips because the underlying
   question genuinely has three MECE branches, not because three reads
   well.
4. **Real result preview** (not a stock illustration) — SIC 7372, the
   real, hand-verified FY2025 numbers from decision 0006: a `RangeBracket`
   showing `[ $2.1B — $276.2B ]`, a `ConfidenceChip` reading `low
   confidence`, `sample_coverage_ratio` stated as `3 of 100 known filers`,
   and a compact `PeerDistributionStrip` snippet for gross margin (ACI
   Worldwide `top_quartile` at 48.99%, 3D Systems `bottom_quartile` at
   33.87%) with its own `low_n_flag` callout visible, not trimmed off the
   preview for tidiness — the landing screen is the first place a visitor
   should see this project's honesty machinery in action, not a place
   where it gets simplified away.
5. **One-click entry point** (rule 8): primary CTA **"See the SIC 7372
   result →"** (jumps straight into the already-computed real dashboard,
   zero wait, matching the number above exactly) plus a secondary **"Run a
   different code →"** (opens the constrained SIC/NAICS selector for a live
   query) — two real, distinct actions rather than one CTA trying to do
   both jobs.

### 9. Rule-15 content decomposition plan

Planned now, before `business-intelligence` implements, using
`information-architecture`'s planning discipline. Reusable primitives
(defined once, reused everywhere — extending, not replacing, the naming
convention both prior projects already established):

- **`Lead`** — one-sentence "so what," first line of any section with
  more than ~3 sentences.
- **`Bullets`** — any enumerable set.
- **`Callout`** — always-visible aside for a caveat a reader would form a
  wrong mental model without skipping (per rule 15's own test) — this
  project's single heaviest user of `Callout` given §7's honesty-machinery
  table.
- **`FootnoteMarker`/`Popover`** — genuinely optional depth (a citation, a
  cross-reference to a decision doc).
- **`StatHighlight`** — a pulled-out number, IBM Plex Mono.
- **`Example`** — a concrete worked case, visually set apart.
- **`RangeBracket`** — this project's own signature primitive (§2/§5):
  any low-high pair, never a bare point.
- **`ConfidenceChip`** — the tier label (§3/§5).
- **`PeerDistributionStrip`** — the single-hue quartile visual (§3/§5).

**Explicit ownership boundary, stated up front to avoid the exact gap
`docs/project-standards.md`'s own change log documents (rule 15's first
real sweep on Factor Lens shipped every section except the one nobody was
assigned)**: per `docs/roadmap.md`'s Phase 9, rule 9a's Interpretation &
Key Takeaways content is authored by `strategy-consultant` as part of the
answer-first deliverable — its rule-15 decomposition duty therefore follows
`strategy-consultant`, not this agent, per rule 15's own corrected
ownership line ("ownership of the spec follows content ownership... not
just the two most obvious owners"). This decision does **not** plan that
section's decomposition; it plans the four sections actually owned here.

**Real World / Corporate Applications** (owned by `brand-creative`):
- `Lead`: "A single PitchBook or S&P Capital IQ Pro seat costs
  $12,000-$70,000 a year[^pricing] — this tool reconstructs the same
  market-sizing-and-comps workflow from data sources that are free."
- `Bullets`: 3-4 concrete corporate scenarios — a PE associate scoping an
  industry TAM before an IC memo without a CapIQ seat; a corp-dev team
  sizing an adjacent market for a build-vs-buy call; an equity-research
  analyst cross-checking a company's own TAM claim in an S-1 or investor
  deck against its real public peer set; a strategy-consulting associate
  building the "market sizing" exhibit under deadline pressure.
- `Callout`: an honest positioning caveat — this class of tool augments,
  never replaces, real paid CapIQ/PitchBook/Preqin access for deal-critical
  decisions (broader coverage, live pricing, real private-company data this
  tool structurally can't reach) — the same "augments, doesn't replace"
  honesty `cross-cloud-spend-trace`'s own Real World section already
  practiced.
- `StatHighlight`: the sourced pricing figure above, pulled out as the
  section's one number that matters.
- `Example`: the real SIC 7372 worked case (Lens 1 $2.15B/3 filers vs.
  Lens 2 $276.2B, `confidence_tier = low`) as the concrete demonstration,
  not a generic story.

**Tools & Technologies** (owned by `brand-creative`, rule 13's
hiring-manager-checklist format, grouped by category with a depth-of-use
line per entry):
- *Data ingestion*: SEC EDGAR/XBRL company-facts + frames API (the real
  tag-normalization fallback hierarchy, decision 0003), BLS QCEW, Census
  Economic Census API (decision 0003).
- *Orchestration*: Airflow (two DAGs, real weekly/monthly cadences matched
  to each source's actual filing/release rhythm, decision 0004).
- *Transformation*: dbt (13 models across staging/intermediate/marts,
  decisions 0005/0006 — the SIC↔NAICS crosswalk seed, the peer-benchmark
  statistics, the TAM-confidence rule), Snowflake (dedicated database/role/
  service-user, decision 0001).
- *Frontend (Phase 8, forward-looking)*: React + Vite + TypeScript +
  Tailwind CSS + shadcn/ui + a real charting library (rule 4's default),
  GSAP for the `RangeBracket`/`PeerDistributionStrip` motion specified in
  §5.
- Each entry gets one line tying it to this project's own real, already-
  verified usage (per decisions 0003-0006's real row counts and spot
  checks), not a generic capability claim.

**References & Formulas** (owned by `brand-creative`):
- `Lead`: "Every figure here traces to one of three documented methods —
  the two-lens TAM build, the peer-quartile statistics, or the
  confidence-tier rule — never a black box."
- Formula blocks (rendered properly, IBM Plex Mono notation, not prose):
  the Public Market Coverage ratio (Lens 1 ÷ Lens 2) with its band-
  interpretation table (decision 0002 §2); the TAM range
  (`least()`/`greatest()` of the two lenses, decision 0006 §3) with the
  `primary_lens` routing table; the peer-quartile `percentile_cont` linear
  interpolation, using the real hand-verified SIC 7372 numbers (p25 =
  0.376504, median = 0.414306, p75 = 0.452107, decision 0006's own
  verification section); the `confidence_tier` rule's exact logic
  (decision 0006 §4).
- `Callout`: why `quartile_position` is never colored red/green (§3/§7's
  own reasoning, restated here for a reader who lands on this page first).
- `StatHighlight`/`Example`: the same real, hand-verified SIC 7372 numbers
  reused from §8's landing preview — one real worked case threaded through
  the whole product, not a different invented example per section.

**Landing/Overview screen** (owned by `brand-creative`, structure specified
in §8): each of the five landing-screen elements is already its own
primitive (mechanism-statement `Lead`, the one real constrained input, the
3-chip concept row, a `RangeBracket` + `ConfidenceChip` +
`PeerDistributionStrip` result preview, two distinct CTAs) — no paragraph
block anywhere on this screen by construction.

### 10. Builder credit (rule 9b)

**Primary placement**: a persistent footer, present on every route, set in
IBM Plex Mono at reduced size — `Built by Ethan Verduzco`, linked to the
project's public GitHub repo once published, styled as a colophon line
(matching the "document, not dashboard" personality — a real printed
report's colophon, not a generic "made with" footer).

**Secondary placement**: the masthead's cover-slate itself (§2) gets a
small trailing byline beneath the `PUBLIC COMPANY` eyebrow line —
`Built by Ethan Verduzco` in the same reduced-size mono — so the credit is
visible on the very first screen a visitor sees, not only discoverable by
scrolling to the footer.

## Consequences

- Phase 8 (`business-intelligence`) implements against this spec directly:
  the cover-slate wordmark (§2), the light-default/dark-secondary token
  table (§3), Source Serif 4 + Public Sans + IBM Plex Mono (§4), the
  `RangeBracket`/`ConfidenceChip`/`PeerDistributionStrip` primitives built
  once and reused everywhere they're specified (§5/§7/§9), the rule-14
  landing screen (§8), and the rule-15 content-decomposition plan (§9) for
  everything this agent owns.
- **What to preserve, nothing to discard**: no frontend implementation
  exists yet (Phase 8 hasn't started) — this is direction ahead of a first
  build, the cleanest point to set it, exactly as rule 4 intends. Nothing
  from Phases 1-6's real pipeline/marts work is touched by this decision.
- **No architecture tradeoff is being forced.** The team's already-mandated
  stack (React + Tailwind + shadcn/ui, rule 4) supports every element
  specified here (Source Serif 4/Public Sans/IBM Plex Mono via self-hosted
  `@font-face` or a font-loading utility, GSAP for the bracket/strip
  motion, shadcn `Tabs`/`Card`/`Badge`/`HoverCard`/`Popover`/`Select`/
  `Table` for the structural primitives) with no need to escalate a
  different technical approach to `pm`/Ethan.
- Rule 9a's Interpretation & Key Takeaways section is **not** planned
  here — per §9's explicit ownership note, it follows `strategy-
  consultant`'s Phase 9 content ownership, not this agent's, and stays that
  agent's rule-15 duty to plan before implementation touches it.
- The `RangeBracket` primitive (§2/§5/§7) is the one place this identity
  asks for genuinely non-trivial implementation work (a synchronized
  bracket-open + count-up animation reused across at least three surfaces)
  — flagged explicitly so Phase 8 scopes it as a real, shared component
  from the start, not a one-off built once and copy-pasted.
- The `shadcn-ui` skill gap (§4) should be re-checked by `business-
  intelligence` before implementation — this decision's component mapping
  is grounded in direct knowledge of shadcn/ui's real documented API, not
  the skill's own (currently unavailable) curated reference.
