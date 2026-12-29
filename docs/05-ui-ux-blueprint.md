# UI/UX Blueprint — CEE Digital Preparation

## Brand direction (working, not final)
Trustworthy, focused and academically serious, not a gimmicky gamification app. Working wordmark 'Tests MCQ' until brand selection. Neutral navy/slate base, restrained teal/blue primary action, success/warning/error semantic colors, warm neutral surfaces; ensure WCAG contrast. Fonts: legible Latin plus Devanagari fallback, math notation using KaTeX (securely rendered). Avoid proprietary branding until cleared.

## Information architecture
Marketing -> home, exam pattern, plans, FAQ, legal
Student -> dashboard, practice, mocks, results/review, mistakes, progress, billing/settings
Staff -> overview, questions, review queue, blueprints, mocks, users, orders, reports/audit

## Screen wireframes (text-level design specification)
### Landing
Header: logo | Exam pattern | Features | Pricing | Sign in | [Start free]
Hero: 'Your CEE preparation, one question at a time' + Verified mock questions + [Practice free] [Explore exam pattern]
Trust section: transparent accuracy, syllabus aligned (not official affiliation), content review status.
Features: chapter practice / mock simulation / mistake notebook / analytics.
Pricing teaser, FAQs, footer with independence disclaimer.

### Dashboard
Top nav: logo, active exam badge, plan status, profile.
Welcome: today's study CTA; progress cards (questions attempted, last 7d accuracy, last mock score), continue attempt banner.
Weak topics (only if sufficient data), recommended practice, upcoming scheduled mock (if enabled).
Empty states for fresh users, expired plan, no analytics.

### Practice setup
Breadcrumb Group I > Subject > Topic; question count selector 10/20/40; include new vs mistakes filters as entitled; fixed check of available published count; CTA Start practice; free cap disclosure before begin.

### Mock catalog/preflight
Cards: 'CEE Group I — Full Simulation', latest blueprint version, 200Q, 180m, scoring; locked/unlocked state; practice mode vs timed mock explicitly distinct.
Preflight modal checklist: internet, timer persists, submission rules and unanswered count.

### Quiz player (critical)
Desktop: top timer/progress; main question stem and four full-width option cards; right sticky palette; footer previous, flag, clear, next, submit.
Mobile: sticky top timer, stem and options with generous taps; bottom action dock; palette opens bottom sheet; never force horizontal scroll; diagrams zoomable with alt text.
Indicators: saved/saving/offline/error, answered/unanswered/flagged; palette accessible to screen reader.

### Results
Hero score / 200, correct, incorrect, unanswered, penalty count; subject-level segmented bars; 'Review answers' and 'Practice weak areas'. Explicitly describe score as mock score, not MEC percentile/rank.
Review mode: answer selected, correct response and full explanation with source/provenance notes, report issue.

### Checkout
Plan details NPR price, duration and inclusions, refund policy, payment provider selection; after redirect pending/success/failure state based only on verified backend order status.

### Admin review
Desktop table sortable by status/topic/author; question editor rich stem + optional media, radio correct answer, explanation, metadata, preview; checker sidebar with errors; reviewer audit actions and diff.

## Design tokens proposal
Spacing 4/8/12/16/24/32; card radius 12px; tap target >=44px; max content width 1200px; exam reading line length ~65-85 chars; headings 28/24/20/16 and body 16; support 200% zoom; visible keyboard focus.

## Screen states specification
Loading skeleton, empty data, network interruption, unsaved answer, locked content, invalid exam content, timer expired, successful grade, payment pending/refused/refunded, suspended account, legal consent required.

## Design deliverables required before coding
Figma (or equivalent) components, responsive low-fidelity wireframes for all listed P0 screens, hi-fi critical screens, complete interaction state flows, 360px/768px/1280px layouts, accessible prototype with at least five Nepal-based students tested. This Markdown is design direction, **not finished graphical mockups**.
