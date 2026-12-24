# Q Planner — Project Rules

> Follow every rule in this file across all development phases.

## Identity
Japanese cherry blossom spring + elegant editorial planner + modern productivity. Soft, premium, calm, comfortable daily, not overly feminine.

## Colors
- Background: `#FFF0F3`
- Secondary: `#FCE7EC`
- Burgundy: `#7D204B`
- Deep wine: `#48172F`
- Accent: `#B52C69`
- Blossom: `#F6B7C9`
- Blush: `#FADCE5`
- Cards: `#FFFBFC`
- Lavender: `#E8DFF1`
- Sky: `#DCECF5`
- Green: `#DCE9D2`
- Gold: `#C99B43`
- Text: `#3C2632`
- Secondary text: `#8A7180`
- Borders: `#EEDCE3`
- Peach (pastel category accent): `#FBE4D8`

Usage rules:
- Burgundy for navigation, selected states and primary buttons.
- Gold only for small highlights.
- Pastels (and peach) for categories.
- Keep strong contrast; no neon or heavy gradients.

## Typography
- `Cormorant Garamond` for headings (italic for greetings).
- `DM Sans` for body and data.
- Thin, refined weights and generous spacing.
- No oversized bold sans headings.

## Components
- Cards with 18–26px corners, fine borders, soft shadows, generous padding.
- Pill buttons (burgundy primary, pink secondary).
- Rounded pink inputs with clear focus.
- Soft modals with backdrop blur.
- Rounded progress bars.
- Lots of whitespace.
- Lucide icons.

## Tech
- React, Vite, JavaScript, custom CSS, Framer Motion, Lucide, Recharts for charts.
- No Bootstrap, Express or PostgreSQL.
- Modular folders: `components`, `pages`, `hooks`, `context`, `services`, `utils`, `styles`, `assets`.
- Inspect any existing project before changing it.

## Cost
- Everything must be free.
- No paid APIs, libraries, assets or services needing a card.

## Data
- Firebase Spark plan only (Google sign-in, Firestore with offline persistence).
- No Cloud Storage or Cloud Functions.
- Security rules so each user can access only their own data.

## Behavior
- Every visible control works.
- No dead buttons, placeholder pages or fake numbers.
- Forms are validated; include toasts, empty, loading and error states.
- Dates are dynamic.
- All progress is calculated from real data.
- Start empty, with an optional "Load demo data" button.
- XP: 10 per task, 5 per habit.
- Streak: consecutive days with at least one completion.
- Undoing a completion removes its XP.

## Layout
- Works on Windows, laptop, tablet and Android.
- Designed intentionally for mobile, touch friendly, no horizontal overflow.

## Process
- Build only the phase requested.
- Run and test it, fix console errors, report what works and what does not, then wait for approval.
