# RumahKu design system

Warm, calm, organised. Sage green is the identity; orange is reserved for emphasis.

## Colour tokens (`src/index.css` → `@theme`)

| Token | Value | Use |
| --- | --- | --- |
| `sage-500` | `#789780` | Primary identity: icons, highlights, progress, focus ring |
| `sage-800` | `#365B46` | Dark green: primary buttons, logo, active text |
| `sage-50…200` | tints | Active nav, selected states, tinted surfaces |
| `accent-400` | `#E9A66A` | Soft orange: notification badge, invitations, "admin" badge |
| `canvas` | `#F8F8F4` | App background |
| `surface` | `#FFFFFF` | Cards, modals, menus |
| `ink` | `#252B27` | Main text |
| `ink-soft` | `#545B56` | Secondary body text (AA contrast on white) |
| `muted` | `#858B86` | Metadata, placeholders, icons |
| `line` | `#E8EBE6` | Borders |
| `danger-500` | `#C2533F` | Destructive actions and errors |

Accessibility note: white text on `#789780` is ~3:1, below WCAG AA for body text, so solid buttons use `#365B46` (~7:1).

## Typography

Plus Jakarta Sans (variable, self-hosted via Fontsource — no third-party font requests).

| Utility | Size / weight | Use |
| --- | --- | --- |
| `text-page-title` | 24→28px / 650 | Page `<h1>` |
| `text-section-title` | 17px / 620 | Modal and section titles |
| `text-card-title` | 15px / 600 | Card headers |
| `text-body` | 14px | Body copy |
| `text-label` | 13px / 550 | Form labels |
| `text-meta` | 12px muted | Timestamps, "Added by" |
| `text-overline` | 11px caps | Sidebar section labels, group headings |

## Shape & elevation

- Radius: controls `10px` (`rounded-control`), cards/modals `16px` (`rounded-card`).
- Shadows: `shadow-card` (barely-there) for cards, `shadow-pop` for menus, modals, toasts. No other shadows.
- Spacing: 4px grid; cards use 20px padding; page gutters 16/24/32px.

## Components (`src/components/ui`)

Button (primary, secondary, ghost, danger, accent; sm/md/lg/icon; loading) · Input / Textarea / Select with label, hint, error and aria wiring · Card / CardHeader / CardBody · Badge · Avatar / AvatarStack · Modal (bottom sheet on mobile, dialog on desktop, focus trap) · ConfirmDialog · DropdownMenu (keyboard navigable) · Toast · SegmentedControl · CheckCircle (44px touch target) · EmptyState · ErrorState · Skeleton · Table · Spinner.

## Patterns

- Every page: `PageHeader` (title, subtitle, primary action), loading skeleton, empty state, error state with retry, toast on success, `ConfirmDialog` before destructive actions.
- Simple create/edit happens in modals; no page navigation for small actions.
- Modules not yet built show a "Coming in Phase N" badge and an explanatory placeholder — never fake data.
- Mobile: bottom navigation with a central quick-add button, a slide-in drawer for the full menu, 44px minimum touch targets.
