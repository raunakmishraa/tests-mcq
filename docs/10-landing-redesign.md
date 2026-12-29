# Landing page redesign — December 2026

## Purpose
Give a prospective CEE student something useful to do on the first visit and a reason to return without requiring a login or payment. The working brand remains Tests MCQ, an independent project.

## Design and copy
Applied the supplied landing-page design guide and reviewed the interface copy against the supplied Unslop skill's factual-preservation and direct-language guidance. This is a redesign, not merely a prose rewrite.

- Warm paper, forest green, restrained lime accents, Manrope typography, a defined type scale and spacing tokens. Flat backgrounds, except for the permitted subtle hero text gradient.
- Replaced the ornamental dashboard mockup and generic “Prepare with clarity. Aim higher.” hero with a live sample question and a concrete benefit.
- Replaced “Everything your CEE prep needs” and “One step closer” with chapter distribution, actual practice actions, answer explanations and a next-day prompt. Eliminated unsupported social proof and repeated feature cards.
- The public experience has a consistent sign-up CTA, an explanatory study photo (original generated illustration, not an actual customer), expandable subject weights, and FAQ.
- Floating navigation, mobile menu with stagger, answer feedback, scroll-triggered entrances and per-word tagline reveal. Motion is optional when reduced motion is requested. Keyboard focus, labels, skip link, metadata, icon and a branded not-found page are included.
- Preserved Group I blueprint numbers (200 questions, 180 minutes, +1/−0.25/0), the independent-project disclosure, and the preview-only payment/content status. The blueprint is versioned; reverify against official notices before release.

## Return-visit mechanism
The public question changes at midnight in Asia/Kathmandu. It rotates through the ten original demo samples in db/demo.json; questions repeat after ten days. One response per calendar day is stored in localStorage with the last seven dates and a consecutive-day streak. No authentication or database connection is needed. The public sample bank is intentionally not secret or part of the scored server-side mock engine. Clearing browser storage or using a different device loses the public streak. Signed-in attempts remain separate.

Before launch, replace the demo rotation with a reviewed, explicitly public daily-question collection and consider account sync and consent-aware retention measurement. No retention uplift has been measured. No new paid entitlement, checkout, or live deployment was introduced.

## Verification
Run from the project root:
- npm run typecheck
- npm test
- npm run build
- npx playwright install chromium
- npm run start (separate terminal)
- npm run test:landing

The landing browser smoke test covers answering, reload persistence, accordion expansion, 390px viewport overflow, mobile menu/escape/navigation, reduced motion, and the missing-page route. It does not require the application database. Existing integration and browser tests remain available for the authenticated app.

Set NEXT_PUBLIC_SITE_URL to the site's actual HTTPS origin before the production build to generate correct social metadata. The example defaults to localhost for development.

### Copy audit notes
The supplied Unslop banned-phrase scanner reported zero violations on the rendered landing copy (including expanded FAQs). Its long-form prose structure/silhouette checks flagged short standalone UI labels and returning to the signup CTA. These are intentional for a scannable interface and navigation; merging button labels or removing the conversion CTA would harm usability. The human review checked the original claims against the current interface, preserved exam numbers and preview limitations, and replaced rather than polished the obsolete decorative mockup.
