# DirectDish UI Quality & Design System Guide

This guide defines the design tokens, core reusable components, and strict architectural rules for building consistent, accessible, and high-performance screens in `apps/web`.

---

## 1. Design Tokens

### Color Palette & Semantic Status Tokens
DirectDish uses semantic CSS custom properties defined in `apps/web/app/globals.css`, supporting automatic dark mode and runtime per-restaurant branding overrides.

| Token | Class / Value | Semantic Meaning & Usage |
|---|---|---|
| **Primary** | `bg-primary`, `text-primary` (`#EA580C`) | Warm culinary terracotta/orange for primary actions, active tabs, and brand highlights. |
| **Background / Card** | `bg-background`, `bg-card`, `bg-muted` | Slate/Zinc neutral surface tokens with dark mode inversion. |
| **Status NEW** | `text-status-new`, `bg-status-new-bg` | Blue badge (`#2563EB`) — incoming unaccepted orders. |
| **Status ACCEPTED**| `text-status-accepted`, `bg-status-accepted-bg` | Indigo badge (`#4F46E5`) — confirmed orders scheduled for kitchen prep. |
| **Status PREPARING**| `text-status-preparing`, `bg-status-preparing-bg` | Amber badge (`#D97706`) — actively cooking on the kitchen stove/oven. |
| **Status READY** | `text-status-ready`, `bg-status-ready-bg` | Emerald green badge (`#16A34A`) — cooked dishes plated and waiting for pickup. |
| **Status SERVED** | `text-status-served`, `bg-status-served-bg` | Slate neutral badge (`#64748B`) — delivered to the dining table. |
| **Status DANGER** | `text-status-danger`, `bg-status-danger-bg` | Rose red badge (`#E11D48`) — rejected, cancelled, or urgent alerts. |

### Typography Scale
- **Headings (Page Level)**: `text-xl sm:text-2xl font-bold tracking-tight text-foreground`
- **Subtitles**: `text-xs sm:text-sm text-muted-foreground mt-0.5 sm:mt-1`
- **Card Titles**: `text-base font-bold text-foreground`
- **Body & Table Text**: `text-xs sm:text-sm text-foreground`
- **Microcopy / Badges**: `text-[10px] font-black uppercase tracking-wider`
- **Kitchen KDS Large Text**: `text-2xl sm:text-3xl font-black` (32px+ for ticket and table numbers)

### Spacing & Layout
- **Page Container**: `max-w-7xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6 flex-1 w-full`
- **Grid Gaps**: `gap-4 sm:gap-6`
- **Control Bar**: `p-3 sm:p-4 rounded-2xl border border-border bg-card/60 shadow-soft-xs`

### Border Radii
- `rounded-lg` (8px): Micro chips, small table controls.
- `rounded-xl` (12px): Standard buttons, input fields, selects, and dropdown menus.
- `rounded-2xl` (16px): Cards, table rows, floating banners, and sheets.
- `rounded-3xl` (24px): Board columns, large dialog cards, and wall-mounted kitchen tickets.
- `rounded-full` (9999px): Status dots, counter badges, and avatar chips.

---

## 2. Standard Components (`components/ui-kit`)

Always import and reuse standard components from `@/components/ui-kit`:

### `PageHeader`
```tsx
import { PageHeader } from '@/components/ui-kit/PageHeader';

<PageHeader
  title="Live Order Board"
  subtitle="Kitchen queue & floor service dispatch"
  badge={<Badge variant="destructive">3 New</Badge>}
  actions={<Button size="sm">Export</Button>}
/>
```

### `StatusBadge`
Accessible badge with automatic `role="status"` and hidden icons for screen readers:
```tsx
import { StatusBadge } from '@/components/ui-kit/StatusBadge';

<StatusBadge status="PREPARING" size="default" />
```

### `Money`
Format paise into Indian Rupees (`₹`) using standard `en-IN` numeral grouping:
```tsx
import { Money } from '@/components/ui-kit/Money';

<Money paise={item.pricePaise} />
```

### `EmptyState` & `ErrorState`
Unified, styled cards for empty and failure conditions:
```tsx
import { EmptyState } from '@/components/ui-kit/EmptyState';
import { ErrorState } from '@/components/ui-kit/ErrorState';

// Empty State
<EmptyState
  icon={UtensilsCrossed}
  title="No active orders"
  description="New customer table orders will slide in here with a live chime."
  action={{ label: "Refresh", onClick: () => refetch() }}
/>

// Error State
<ErrorState
  title="Could not load reports"
  message="Network request failed. Please check your connection."
  onRetry={() => refetch()}
  retryLabel="Try Again"
/>
```

### `LoadingSkeletons`
Pre-built skeletons matching screen geometry:
- `<CardSkeleton />`
- `<ListSkeleton count={4} />`
- `<OrderBoardSkeleton />`

---

## 3. Strict Rules for Adding New Screens

Every page added to `apps/web` must strictly adhere to these 5 criteria:

### 1. Mandatory 4 States Rule
Every screen must handle and render:
1. **Loading State**: Visual skeleton loaders matching the content layout (never a bare empty white box).
2. **Empty State**: Friendly `<EmptyState>` with a relevant Lucide icon, explanatory copy, and recovery action.
3. **Error State**: Resilient `<ErrorState role="alert">` with clear messaging and an interactive retry button.
4. **Offline / Reconnection State**: Non-blocking connection banner or `<ConnectionIndicator>` with polling fallback.

### 2. Accessibility Checklist (WCAG 2.1 AA)
- **Not Color-Only**: Status indicators must always contain text or screen-reader text (`<span className="sr-only">Order status: Ready</span>`).
- **Icon-Only Buttons**: Every `<Button size="icon">` must have an explicit `aria-label` and `title`.
- **Decorative Icons**: Pass `aria-hidden="true"` to Lucide icons that accompany readable text.
- **Dialog Focus & Semantics**: Always provide both `<DialogTitle>` and `<DialogDescription>` for Radix focus and screen-reader accessibility.
- **Keyboard Navigation**: Ensure tab sequence is logical and buttons respond to Enter/Space.

### 3. Responsive & Overflow Prevention
- Layout must be tested at **360px** (Mobile), **768px** (Tablet), **1024px** (Laptop), and **1440px** (Desktop).
- Zero document-level horizontal overflow (`document.documentElement.scrollWidth <= window.innerWidth`).
- Wrap data tables in `<div className="overflow-x-auto">`.
- Wrap navigation/filter chip bars with `flex-wrap` or horizontal scroll containers.
- Minimum touch target: **44×44px** on mobile, **64px** on kitchen display screens.

### 4. Performance & Dynamic Imports
- **Heavy Libraries**: Libraries such as `recharts` and `qrcode` must **never** be imported directly in page root files. Extract them to dedicated client components and dynamically import via `next/dynamic` with `ssr: false` and a skeleton fallback.
- **Image Optimization**: Client-side resizing and WebP compression (`maxDim = 1000px`, `quality = 0.82`) before upload.
- **Optimistic UI**: Use TanStack Query snapshot rollbacks with error toasts on failure.

### 5. Automated Verification
Always verify changes with the project test suite:
```powershell
# TypeScript Typecheck
node node_modules/typescript/bin/tsc --noEmit -p apps/web/tsconfig.json

# Playwright E2E Tests
node node_modules/@playwright/test/cli.js test
```
