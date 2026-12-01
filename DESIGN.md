# CareerPath Design Direction

## 1. Five-Line Direction

- **Product.** A career exploration and learning-roadmap app that helps Indonesian students, fresh graduates, and job seekers discover matching roles, map skills, and track applications.
- **Character.** Warm, structured, encouraging, grounded.
- **World.** Study desk, notebook paper, compass, and route markers.
- **Moments.** (1) The Peta Belajar roadmap waypoints and Tes Potensi radar match view with tabular numbers; (2) The landing hero pairing a plain editorial statement with a live CareerPath roadmap preview.
- **Signature.** Numbered route waypoint nodes (`01`–`04`) connected by a hairline route track, used on the landing journey and learning roadmap steps.

## 2. Design Read & Dials

> Reading this as: Career exploration platform and workspace for Indonesian students and job seekers, in a crisp white editorial style with CareerPath's brand purple accent, dial `ENERGY 2 / RHYTHM 2 / MOTION 1`.

## 3. Tokens

- **Palette (Light, White Background + Brand Purple):**
  - Page background (landing/auth & workspace): `#ffffff`
  - Card surface: `#ffffff`
  - Raised surface (inputs, active rows, secondary callouts): `#f5f4f8`
  - Hairline border: `rgba(24, 24, 27, 0.10)`
  - Primary text: `#18181b`
  - Secondary text: `#3f3f46`
  - Muted text & icons: `#5e5d68` (WCAG AA >= 4.5:1 on white and `#f5f4f8`)
  - Accent (brand purple): `#6d28d9` (hover `#5b21b6`, soft wash `rgba(109, 40, 217, 0.08)`, contrast `7.11:1` with white text)
  - Semantic: positive `#15803d`, warning `#9a5b13`, error `#b91c1c`
- **Typography:**
  - Interface: `Instrument Sans` (`400`, `500`, `600`)
  - Display headlines (landing/auth `h1` & major section `h2` only): `Newsreader` (`400`, `500`)
  - Figures, indices & code/meta: `JetBrains Mono` with `font-variant-numeric: tabular-nums`
- **Scale & Geometry:**
  - 4px spacing grid (`4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80`)
  - Radii: `16px` panels, `12px` cards, `8px` controls/inputs/buttons, `6px` tags/keycaps
  - Line icons: single 1.5-stroke SVG icon set (`16px` / `18px`), colored via secondary/muted text role
  - Motion: single curve `cubic-bezier(0.22, 1, 0.36, 1)`, `150ms`–`240ms` color/surface/opacity/transform transitions only; `prefers-reduced-motion: reduce` respected
