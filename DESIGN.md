# Foxglove Library — Reading Challenge Tracker

## 1. Product concept

A seasonal reading challenge for a fictional neighbourhood library. The page should feel
like a beautifully printed library pamphlet brought to life: warm paper, deep ink, a
single confident serif voice, and just enough gold to mark the important moments.

This is **not** an admin dashboard. It is a reader's companion: a welcome, a season
overview, a shelf of books, and a note from the librarian. Progress is celebrated quietly,
never gamified with badges, confetti, or a wall of charts.

**Brand:** Foxglove Library
**Programme:** The Autumn Reading Challenge · 2026
**Tagline:** Six books. One season. A shelf of your own.

---

## 2. Visual direction

| Attribute | Decision |
| --- | --- |
| Mood | Editorial, tactile, unhurried, premium |
| References | Independent bookshop catalogues, literary journals, letterpress stationery |
| Light | Warm off-white paper, low-contrast rules, soft directional shadows |
| Color story | Forest green + cream + muted gold, with book-specific accents on covers |
| Type | Fraunces (display serif) + Inter (body sans) |
| Texture | A barely-visible paper grain, thin rules, arch and circle motifs |
| Motion | Gentle: reveals, lifts, progress draws. Nothing bounces or flashes. |
| Imagery | Bespoke SVG book covers and a custom reading-room illustration. No stock photos. |

The page alternates **paper → deep forest → paper** so the new welcome film feels like a
chapter break, while the footer returns to warm paper to close the book.

---

## 3. Design tokens

### Color

| Token | Hex | Use |
| --- | --- | --- |
| `--paper` | `#F7F2E8` | Page background |
| `--paper-deep` | `#F0E7D6` | Alternate bands, poster surround |
| `--surface` | `#FCF9F2` | Cards, nav, inputs |
| `--surface-soft` | `#F3ECDE` | Image mats, subtle panels |
| `--forest` | `#16382C` | Primary brand, dark panels, primary buttons |
| `--forest-deep` | `#0D281F` | Depth within dark panels |
| `--forest-soft` | `#26503F` | Hover states on forest |
| `--ink` | `#1B2A22` | Headings and primary text |
| `--ink-soft` | `#55645A` | Body copy |
| `--muted` | `#6E786F` | Secondary labels, metadata |
| `--gold` | `#C99147` | Decorative accent, rules, icons |
| `--gold-soft` | `#E6C992` | Highlights on dark |
| `--gold-ink` | `#895A22` | Gold text on light for contrast |
| `--sage` | `#A9B8A2` | Illustration, borders on dark |
| `--sage-pale` | `#DEE5D6` | Tinted backgrounds |
| `--rust` | `#A8573C` | Editorial accent, illustration warmth |
| `--line` | `#E2D8C6` | Hairlines and card borders |
| `--line-strong` | `#CFC2AB` | Stronger dividers |
| `--cream` | `#F8F3E7` | Text on forest |
| `--success` | `#2F6B4F` | Finished states |

On light paper, gold never carries small text at full brightness; use `--gold-ink`.
On forest, use `--gold-soft` and `--cream`.

### Typography

Self-hosted through Fontsource variable packages, with robust system fallbacks.

- **Display:** Fraunces, 300–600, with italic for emphatic lines.
  Fallback: `"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif`
- **Body:** Inter, 400–600.
  Fallback: `"Segoe UI", system-ui, -apple-system, sans-serif`

| Role | Size | Weight | Notes |
| --- | --- | --- | --- |
| Hero h1 | `clamp(3.1rem, 6.3vw, 5.5rem)` | 400 | 0.94 line-height, −0.035em tracking |
| Section h2 | `clamp(2.2rem, 3.6vw, 3.35rem)` | 400 | 1.04 line-height, −0.025em |
| Category h3 | `clamp(1.9rem, 3vw, 2.6rem)` | 400 | — |
| Book title | 1.4rem | 450 | 1.15 line-height |
| Body | 1rem | 400 | 1.68 line-height |
| Lede | `clamp(1.05rem, 1.35vw, 1.18rem)` | 400 | 1.7 line-height |
| Eyebrow | 0.6875rem | 600 | 0.18em tracking, uppercase |
| Meta | 0.75–0.8125rem | 500 | Slight tracking |
| Numerals | Fraunces | 400 | Tabular feeling, used for stats |

Italic lines inside headings use a lighter gold or a lighter cream on forest.

### Spacing & shape

- Base spacing unit: **8px**; major rhythm uses 16, 24, 32, 48, 64, 96, 128.
- Container: `min(1180px, 100% − 48px)` desktop, 32px tablet, 20px mobile.
- Section vertical padding: `clamp(72px, 9vw, 128px)`.
- Radii: 10px (small), 16px (controls), 22px (cards), 30px (panels), 999px (pills).
- Borders: 1px `--line`; dark panels use 1px rgba cream 12%.
- Shadows:
  - `--shadow-sm: 0 1px 2px rgba(23,42,33,.05), 0 8px 24px -18px rgba(23,42,33,.28)`
  - `--shadow-md: 0 2px 4px rgba(23,42,33,.04), 0 24px 52px -30px rgba(23,42,33,.4)`
  - `--shadow-lg: 0 36px 80px -38px rgba(13,40,31,.55)`

### Texture & ornament

- Fixed paper-grain overlay at ~3.5% opacity, pointer-events none.
- Fine gold rules with small diamond terminators.
- Oversized outlined arch/circle behind the hero art.
- Circular rotating seal using real SVG text on a path.
- Custom cover art per book, using the shared palette so the shelf feels curated.

---

## 4. Page architecture

```
Header
├── Announcement bar (programme dates, "How it works")
└── Sticky navbar (brand, chapter links, reading-log CTA, mobile menu)

Main
├── 01 Hero
│   ├── Eyebrow + editorial headline + introduction
│   ├── Primary / secondary actions + season meta
│   └── Book-stack art, current-read card, rotating seal
├── 02 Season overview
│   ├── Section heading + dynamic reading note
│   └── Forest panel
│       ├── Animated circular progress + pages read
│       ├── Four stat cells
│       └── Fiction / nonfiction split bars
├── 03 The shelf
│   ├── Section heading
│   ├── Fiction header + 3 premium book cards
│   └── Nonfiction header + 3 premium book cards
├── 04 Reading room
│   ├── Copy, signature, play action
│   └── Illustrated film poster with play control
└── Footer
    ├── Closing statement + newsletter
    ├── Explore / Visit / Follow
    ├── Oversized brand wordmark
    └── Legal line + back to top

Overlays
├── Reading-log dialog (progress slider, finish action, local persistence)
├── Welcome film dialog
├── Mobile navigation
└── Toast notifications
```

Section numbering is editorial (`01 — Your season`), not navigational. Category blocks
are nested inside the shelf chapter.

---

## 5. Component hierarchy & behaviour

### Announcement bar
Thin forest strip. Left: programme status; right: dates and a quiet link. Hidden below 720px.

### Navbar
- Transparent over hero at the top; becomes cream with blur + hairline after 24px scroll.
- Brand emblem: hand-drawn open-book mark inside a forest circle.
- Desktop links use small caps with an active gold dot.
- CTA pill includes a miniature circular progress ring.
- Mobile: 44px menu button → full-height paper overlay with numbered serif links.

### Hero
- 12-column feel: copy left (about 55%), art right.
- Art uses three real cover SVGs at different tilts on a CSS "shelf" shadow, plus a
  floating current-read card and a rotating circular seal.
- Mobile simplifies to one upright cover + current-read card, keeping the season visible
  without shrinking the type.

### Progress panel
- `role="group"` with a clear heading; the percentage is not color-only.
- Animated ring using `pathLength="100"` and stroke-dashoffset.
- Four stats separated by hairlines on desktop, 2×2 on tablet, stacked on small mobile.
- Split bars animate when scrolled into view.
- All numbers update live when the reader logs progress.

### Book card
- Anatomy: cover mat + status chip → micro-meta → serif title → author → page count +
  percent → progress bar → action row.
- Card radius 22px, 1px border, very soft shadow. Hover lifts 4px, deepens shadow, and
  gently scales the cover; focus-visible gets a gold ring.
- Status chips: Finished (forest/sage), Reading (gold tint), Just started (neutral).
- Finished books swap the action label to "Revisit this book" and show the finish date.

### Reading-room section
- Full-bleed deep forest band with a faint gold radial glow and grain.
- Two columns: copy/signature and a 4:3 illustrated poster.
- Poster has a warm illustration, film-style overlaid captions, and a circular play button
  with a slow pulsing halo.
- Opens a shadcn/Radix `Dialog` with a 16:9 embedded film; Esc/backdrop close, focus restored.

### Footer
- Returns to paper with a top hairline.
- Large serif closing line, newsletter form with inline success state.
- Three link columns plus address/hours.
- Oversized, low-contrast "FOXGLOVE" wordmark anchors the page.
- "Back to top" appears as a quiet text control.

### Reading-log dialog
- Opened from any book card's action (or cover).
- Contains cover, category/status, title, author, short description, page slider, ±10 page
  controls, "Save progress", "Mark as finished".
- Persists to `localStorage` under `foxglove-reading-log-v1`.
- Updates card status, bars, hero card, overview stats and section note immediately.
- Saving shows a short toast; the dialog closes and focus returns to the card action.

### Motion
- Entrance reveals: 12px rise + fade, 700ms, staggered by 60ms.
- Buttons/links: 180–220ms color and transform transitions.
- Progress: 900–1400ms eased draw.
- Seal: 40s linear rotation.
- All animation disabled under `prefers-reduced-motion: reduce`.

---

## 6. Responsive behaviour

| Breakpoint | Layout |
| --- | --- |
| ≥ 1120px | Full editorial layout, 3-across shelf, asymmetric hero |
| 900–1119px | 2-across shelf, slightly tighter type; progress panel stacks |
| 720–899px | Hero stacks (art centered), video section stacks, nav collapses |
| 480–719px | Single-column shelf, 2×2 stats, simplified hero art |
| < 480px | Single stats, full-width buttons, reduced ornament |

Touch targets are at least 44×44px. The mobile menu locks body scroll and closes on link
selection or Esc.

---

## 7. Accessibility

- Skip-to-content link.
- Semantic landmarks: `header`, `nav`, `main`, `section` with accessible names, `footer`.
- One `h1`, sequential `h2`/`h3`; book titles are `h3` inside category sections.
- Radix Dialog for overlays; focus is trapped, Esc closes, and the opener regains focus.
- Slider has visible label, value text, and `aria-valuetext` in pages.
- Progress is communicated with text (pages + %) and ARIA values, never color alone.
- Contrast: forest/cream (≈10:1), ink/paper (≈12:1), muted/paper (≈4.8:1).
- Visible `:focus-visible` states in gold/forest.
- Reduced motion respected; no essential information relies on animation.
- Toasts announce through an `aria-live` region; the slider exposes page values as text.

---

## 8. Content model

Each book carries: `id`, `title`, `author`, `category`, `pages`, `page`, `status`,
`finishedOn`, `blurb`, `cover`. The initial season is 1,828 pages across six books:

| Shelf | Book | Pages | Initial place |
| --- | --- | ---: | --- |
| Fiction | The Hobbit | 310 | p. 223 · 72% |
| Fiction | Matilda | 240 | finished |
| Fiction | The Secret Garden | 331 | p. 116 · 35% |
| Nonfiction | The Story of My Life | 408 | finished |
| Nonfiction | A Brief History of Time | 256 | p. 123 · 48% |
| Nonfiction | The Diary of a Young Girl | 283 | p. 51 · 18% |

---

## 9. Frontend stack & architecture

### Selected stack

| Layer | Choice | Role |
| --- | --- | --- |
| UI | React 19 | Component-based sections and interactive reading log |
| Build | Vite | Fast dev server, TypeScript build, static production output |
| Language | TypeScript | Typed books, progress state, form schemas |
| Styling | Tailwind CSS v4 | Utility composition backed by CSS-first design tokens |
| Primitives | shadcn/ui (Radix) | Accessible Dialog, Slider, Form, Button, Input, Sonner toast |
| Icons | lucide-react | Consistent 1.5px stroke iconography |
| Forms | React Hook Form + Zod | Reading-log validation and newsletter form |
| HTTP | Axios | Configured client/service boundary for the future API |
| Persistence | localStorage | Browser-side reading log for this frontend phase |

The experience is intentionally a **single page** with anchor navigation. No router is
needed yet; the structure leaves room to add `/shelf`, `/book/:id`, or member routes later.

### Tailwind v4 token strategy

Design tokens live in `src/index.css` inside `@theme`, so they are usable as both CSS
variables and Tailwind utilities:

```css
@theme {
  --color-paper: #f7f2e8;
  --color-forest: #16382c;
  --color-gold: #c99147;
  --font-display: "Fraunces", "Iowan Old Style", Georgia, serif;
  --font-sans: "Inter", "Segoe UI", sans-serif;
  --radius-card: 1.375rem;
  --shadow-float: 0 24px 52px -30px rgb(23 42 33 / 0.4);
}
```

This yields utilities such as `bg-paper`, `text-forest`, `font-display`, `rounded-card`.
Complex editorial details (grain, seal, flashcard stack, custom range thumb) remain
small dedicated CSS layers rather than long utility strings.

### State model

```ts
type Category = "fiction" | "nonfiction";

type Book = {
  id: string;
  title: string;
  author: string;
  category: Category;
  pages: number;
  cover: string;
  blurb: string;
  finishedOn?: string;
};

type ReadingLog = Record<Book["id"], { page: number }>;
```

`ReadingLogProvider` owns the log, hydrates from `localStorage` (`foxglove-reading-log-v1`),
and exposes derived season stats. Book cards, the hero card, navbar mini-ring, and the
overview panel all read from the same source, so one saved update keeps the page coherent.

Storage is accessed through a small `readingLogRepository` interface. It currently resolves
local data; an Axios-backed implementation can replace it without touching the components.
Axios is initialized with a base URL and JSON defaults but is not called until a backend
exists.

### Component map

```
App
├── AnnouncementBar
├── SiteHeader
│   ├── BrandMark
│   ├── DesktopNav
│   └── MobileMenu (Radix Dialog)
├── Hero
│   ├── CoverStack
│   ├── CurrentReadCard
│   └── RotatingSeal
├── ProgressOverview
│   ├── ProgressRing
│   ├── SeasonStats
│   └── CategorySplitBars
├── Shelf
│   ├── CategorySection (fiction / nonfiction)
│   └── BookCard × 6
├── ReadingRoom
│   ├── VideoPoster
│   └── FilmDialog (shadcn Dialog)
├── SiteFooter
│   └── NewsletterForm (RHF + Zod)
├── ReadingLogDialog (RHF + Zod + shadcn Dialog/Slider)
└── Toaster (Sonner)
```

### Forms & validation

**Reading log** — page number must be an integer between 0 and the book's total pages.
The slider is the primary control; a page input and ±10-page buttons offer precision.
Submitting to 100% marks the book finished; lowering it returns it to "Reading".

**Newsletter** — email required and valid; success swaps the form for a short
editorial confirmation (front-end demo, no email is sent).

### File plan

```
index.html                     Vite entry + metadata
package.json                   scripts + dependencies
tsconfig*.json / vite.config.ts
src/
  main.tsx
  App.tsx
  index.css                    Tailwind v4 theme tokens, global layers, artwork
  components/
    books/BookCard.tsx
    books/ReadingLogDialog.tsx
    common/BrandMark.tsx
    common/ProgressBar.tsx
    common/ProgressRing.tsx
    common/Reveal.tsx
    common/RotatingSeal.tsx
    common/SectionHeading.tsx
    layout/AnnouncementBar.tsx
    layout/SiteHeader.tsx
    layout/MobileMenu.tsx
    layout/NewsletterForm.tsx
    layout/SiteFooter.tsx
    sections/Hero.tsx
    sections/ProgressOverview.tsx
    sections/Shelf.tsx
    sections/CategorySection.tsx
    sections/ReadingRoom.tsx
    ui/*                       themed shadcn primitives
  context/                     reading-log + dialog contexts
  data/books.ts                books, season, film metadata
  hooks/                       useInView, useActiveSection
  lib/
    api.ts                     Axios client scaffold for a future backend
    reading-log.ts             derived stats, status, formatting
    reading-log-repository.ts  localStorage adapter
    reading-log-schema.ts      Zod storage validation
    utils.ts                   class-name helper
  providers/                   reading log state + dialog controller
  types/reading.ts
public/
  covers/*.svg                 six bespoke covers
  video/welcome.mp4            self-hosted 24s welcome film
  video/welcome-poster.jpg     film poster frame
  video-poster.svg             reading-room illustration
  favicon.svg
docs/preview.jpg               project preview
DESIGN.md
README.md
```

No backend is required for this phase. Every interaction is fully usable and persists
locally. The repository boundary keeps the eventual API integration contained.
