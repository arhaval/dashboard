# Arhaval Dashboard

Production-grade internal operations panel for team management, work tracking, payments, financials, and social media performance.

## Project Overview

**Type:** Enterprise Internal Dashboard  
**Stack:** Next.js 14 (App Router) + Supabase + TypeScript + Vercel  
**Status:** Production Development  

This is NOT a demo project. All code must be production-ready, secure, and scalable.

---

## Development Mindset

This project follows a **product mindset**, not a project mindset.

### Core Principles

- **Long-term product**: This is a permanent internal tool, not a temporary solution
- **Reusability first**: Every feature, component, and function must be designed for reuse
- **No quick hacks**: Avoid one-off logic, shortcuts, or "just make it work" solutions
- **Systems thinking**: Think in systems and modules, not individual pages
- **Future-proof**: Code must be maintainable by a future team member who has never seen it
- **Design stability**: Never redesign the UI theme unless explicitly instructed by the user

### Decision Framework

Before writing any code, ask:
1. Can this be reused elsewhere?
2. Will this be maintainable in 6 months?
3. Does this follow established patterns?
4. Is this the simplest solution that works?

---

## Design Philosophy

### Visual Identity

**Aesthetic:** Grafit yüzeyler, metalik ana eylem, tek parlak yeşil vurgu (referans: "AI CFO Platform", Behance 257402813; kullanıcı kararı 2026-12-16)
**Theme:** Yalnız koyu tema
**Status:** LOCKED - Do not modify without explicit instruction

> The single source of truth is `src/app/globals.css`. The values below mirror
> it; if they ever disagree, the CSS wins and this block is the thing to fix.

```
Backdrop:              #060708 (kabuk zemini)
Card:                  --surface-card (degrade #191B1D → #0D0F10), düz karşılığı #121416
Raised:                #1D1F22 (seçili öğe, iç kutu)
Sunken:                #0C0E0F (form alanı, kart içindeki çukur)
Border / Hover:        #202326 / #3A3E43

Text:                  #F6F6F7 / #ABADB5 / #80828B

Accent (yeşil):        #62EA5A — veri ve durum; üstündeki yazı --color-on-accent
Success / Warning:     #4FE046 / #F5E31C
Error / solid:         #F23D58 / #D61C3C
Info (mavi):           #7C9BFF — sürüyor, otomatik, bilgi
```

Yüzey sınıfları (`globals.css`, `@layer components`):

| Sınıf | Kullanım |
|-------|----------|
| `surface-card` | Her kart ve panel |
| `surface-control` | Kart içi kutu, ikincil düğme, sekme çerçevesi |
| `surface-metal` | Ana düğme, seçili filtre, baş harf kutusu |
| `surface-glow` | Sayfada en çok BİR kart; `data-tone` durumu söyler |
| `surface-promo` | Yan menüdeki "Yeni kayıt" kartı; başka yerde kullanılmaz |
| `dot-meter` | Noktalı ölçek, `ui/dot-meter.tsx` üzerinden |
| `tick-meter` | Çentikli ölçek (satır içi ilerleme), `ui/tick-meter.tsx` üzerinden |

### Typography

Tek aile: **Urbanist** (next/font/google, `latin` + `latin-ext`, 400-700). Rakamlar da
aynı yazıyla, `tabular-nums`. `--font-mono` da Urbanist'e bağlıdır. ₺ işareti
sistem yazısından gelir ('Lira' @font-face): Urbanist'inki kalın yazıda topaklanıyor.

### Design Rules

- Ana düğme metalik ve renksizdir; yeşil düğme yoktur. Sayfa başına bir ana eylem.
- Renk anlam taşır: yeşil iyi / öne çıkan, sarı dikkat, kırmızı sorun, mavi sürüyor. Bağlantı ve seçili öğe beyazdır.
- İş türü renkleri: Yayın mavi, Seslendirme sarı, Kurgu yeşil.
- Büyük rakamlar ince (500), etiketler cümle düzeninde ve soluk; BÜYÜK HARF etiket yok.
- Sütun grafikte yalnız öne çıkan sütun doludur, kalanı taralıdır (`BarsChart`).
- Değişim her yerde `Trend` / `DeltaMark` ile gösterilir.
- Sayı kartı tek biçimdir (`KpiCard`): soluk etiket + bilgi işareti, beyaz değer, altında değişim. İkon ve renkli değer yok. Sayfanın ana düğmesi hep başlık satırındadır.
- Sayfa başlığında ikon yok: "Başlık · açıklama ● durum". Ayrıntı sayfasında solda `back` ("‹ Geri |"), kişi sayfasında `leading` avatar.
- Kart ızgaraları `gap-2`, bölümler arası `mt-6`. Sayfa sırası: sayı kartları → büyük grafik + yan kart → tablolar.
- Tablolar `surface-card` içindedir, satırlar ince çizgiyle ayrılır; dönüşümlü satır zemini `globals.css`'ten gelir, elle yazılmaz. Pencereler yalnız `Dialog` ile açılır.
- Durum rozetleri: hap, soluk zemin, kenarsız. Uyarı kutuları da kenarsız.
- Yarıçap: kart 16px, kontrol 10px, küçük öğe 7px. Gölge yok (yalnız üstte tek çizgi ışık).
- Hardcoded renk yok; Tailwind palet sınıfı (`bg-red-500` gibi) da yok. CSS değişkeni kullan.
- Spacing: 4px base unit (4, 8, 12, 16, 24, 32, 48, 64)

---

## UI Consistency & Design System

### Layout System (Mandatory)

All pages MUST use the shared dashboard layout. No exceptions.

```
┌──────────┬──────────────────────────────────────────┐
│          │                                          │
│          │                                          │
│ Sidebar  │              Content                     │
│          │                                          │
│          │                                          │
└──────────┴──────────────────────────────────────────┘
```

**Layout Rules:**
- Layout structure is FIXED: Sidebar (kart) → Content. Yan menü: görünüm satırı (aramayı açar), düz satırlar ve açılır gruplar, "Yeni kayıt" kartı, kullanıcı kartı; ikon şeridine daralır. Masaüstünde ayrı üst çubuk yok; `PageShell` başlık satırı arama ve bildirimi taşır. Telefonda `Header` + alt sekme çubuğu
- Pages must NOT create custom layouts
- All layout components live in `src/components/layout/`
- Content area has consistent padding: `p-6` (24px)

**Telefon ve klavye:** Klavye açılınca `KeyboardViewport` (`layout/keyboard-viewport.tsx`) kabuğu ve `Dialog`'u görünen alana sığdırır (`html[data-keyboard]`, `globals.css`). Pencerelere `dvh` ile yükseklik verilmez; telefonda tam boy için `max-sm:h-full`. Tam ekran katman kayan alanın içine çizilmez: `Dialog` bunu kendisi yapar, elle yazılan `LayerPortal` (`ui/layer-portal.tsx`) kullanır; içeride kalan `fixed` öğeyi iOS kesiyor. Form hatası kaydet düğmesinin üstünde yazar, eksik alana kaydırılır.

**Geri hareketi:** Açık pencere, menü ve arama telefonun geri hareketiyle kapanır, sayfadan çıkılmaz. `Dialog` bunu kendisi yapar; elle yazılan tam ekran katman `useBackClose(open, onClose)` kullanır (`src/lib/overlay-history.ts`, dinleyicisi `src/instrumentation-client.ts`'te Next'ten önce kurulur). Pencereyi kapatıp `router.push` / `replace` çağıran kod bunu `afterLayersClose` içinde yapar.

**Sunucu işlemi hatası:** İstemcide server action `useTransition` ile değil `useActionTransition` ile çağrılır; internet kopunca ya da telefonda eski sürüm açık kalınca sayfa çökmez, uyarı çıkar. Eski sürüm kendiliğinden yenilenir (`layout/app-health.tsx`, `/api/surum`); yazı yazılmışsa ya da pencere açıksa yenilenmez. Kurallar `src/lib/action-error.ts` (`check:action-error`).

### Page Structure (Mandatory)

Every page MUST follow this structure:

```tsx
// src/app/(dashboard)/[module]/page.tsx

export default function ModulePage() {
  return (
    <PageShell
      title="Page Title"
      description="Optional description"
      actions={<ActionButtons />}  // Optional
    >
      {/* 1. Filters/Controls (if needed) */}
      <FilterBar />
      
      {/* 2. Content (cards/tables/charts) */}
      <ContentSection />
    </PageShell>
  );
}
```

### PageShell Component

Every page MUST be wrapped in `PageShell`. This component provides:
- Consistent page header with title
- Breadcrumb navigation
- Action button slot
- Consistent content spacing

```tsx
interface PageShellProps {
  title: string;
  back?: { href: string; label?: string };  // ayrıntı sayfaları
  leading?: React.ReactNode;                // avatar / logo
  description?: string;
  status?: { label: string; tone: 'success' | 'warning' | 'error' };
  actions?: React.ReactNode;
  children: React.ReactNode;
}
```

### UI Primitives (Mandatory)

All UI elements MUST use components from `src/components/ui/`:

| Element | Component | Location | Status |
|---------|-----------|----------|--------|
| Buttons | `Button` | `ui/button.tsx` | ✅ |
| Inputs | `Input` | `ui/input.tsx` | ✅ |
| Multi-line inputs | `Textarea` | `ui/textarea.tsx` | ✅ same look as `Input` |
| Select | `Select` | `ui/select.tsx` | ✅ |
| Labels | `Label` | `ui/label.tsx` | ✅ |
| Cards | `Card` | `ui/card.tsx` | ✅ |
| Badges | `Badge` | `ui/badge.tsx` | ✅ |
| Section headers | `Section`, `SectionHeader` | `ui/section.tsx` | ✅ |
| Titled panels (header row + rows) | `Panel`, `PanelHeader`, `PanelLabel`, `PanelBody`, `PanelEmpty` | `ui/panel.tsx` | ✅ |
| Single figures | `Metric`, `MetricRow` | `ui/metric.tsx` | ✅ |
| Stat boxes | `KpiCard` | `ui/kpi-card.tsx` | ✅ tek sayı kartı; `featured` = ışıklı + noktalı ölçek |
| Info mark on cards | `InfoHint` | `ui/info-hint.tsx` | ✅ |
| Progress in rows | `TickMeter` | `ui/tick-meter.tsx` | ✅ |
| Ring gauge | `Ring` | `ui/ring.tsx` | ✅ |
| Empty states | `EmptyState` | `ui/empty-state.tsx` | ✅ |
| Column chart | `BarPlot` | `charts/bar-plot.tsx` | ✅ |
| Pagination | `Pager` | `ui/pager.tsx` | ✅ |
| Confirm prompts | `ConfirmDialog` | `ui/confirm-dialog.tsx` | ✅ |
| Avatars | `Avatar`, `initials` | `ui/avatar.tsx` | ✅ |
| Tables | — | — | ❌ tablolar elle yazılı (`surface-card` içinde) |
| Modals | `Dialog` | `ui/dialog.tsx` | ✅ controlled; bottom sheet on phone, centered card on wide screens |
| Page / link tabs | `Tabs`, `SegmentedControl`, `LinkTabs` | `ui/tabs.tsx`, `ui/link-tabs.tsx` | ✅ navigation between URLs |
| In-page tabs | `PanelTabs`, `TabPanel` | `ui/panel-tabs.tsx` | ✅ WAI-ARIA tabs, arrow/Home/End keys; same look as `Tabs` |
| Links that look like buttons | `buttonClass` | `ui/button.tsx` | ✅ same look as `Button` |
| Filter pills | `FilterChip`, `FilterLink` | `ui/filter-chip.tsx` | ✅ seçili olan metaldir |
| Toggle boxes | `CheckToggle` | `ui/check-toggle.tsx` | ✅ |
| Page's main button from a client component | `PageAction` | `layout/page-action.tsx` | ✅ draws into the `PageShell` title row |
| Toasts | `ToastStack` | `ui/toast.tsx` | ✅ sağ üstte, 8 sn'de kapanır; biriken haber tek kutuda |
| Chart tooltips | `CHART_TOOLTIP` | `charts/chart-tooltip.ts` | ✅ |
| Dropdowns | `DropdownMenu` | — | ❌ never written |

The ❌ rows are the main reason the panel reads as homemade: a primitive listed
here but missing gets re-invented on every page, each copy a few pixels off.
Badges were the worst case — ~110 hand-made ones before `ui/badge.tsx` existed.
When reaching for a missing primitive, write it here first, then use it.

**Rules:**
- No custom page-level styling
- No inline styles
- No one-off component variations
- Extend existing components if needed, don't create duplicates

### Theme Rules (Enforced)

| Rule | Requirement |
|------|-------------|
| Colors | Use CSS variables only (`var(--color-*)`) |
| Border Radius | `--radius-lg` kart, `--radius-md` kontrol, `--radius-sm` küçük öğe |
| Spacing | 4px scale only (4, 8, 12, 16, 24, 32, 48, 64) |
| Shadows | NONE - use borders for elevation |
| Theme Changes | PROHIBITED without explicit instruction |

### Prohibited UI Patterns

- ❌ Different styles per page
- ❌ Experimental or custom layouts
- ❌ Playful or game-like visuals
- ❌ Animated backgrounds or decorative elements
- ❌ Custom scrollbars
- ❌ Gradient text; `surface-metal` dışında gradient düğme
- ❌ Icon-only buttons without tooltips
- ❌ Inconsistent spacing between pages

---

## Architecture

### Layer Separation (Enforced)

```
┌─────────────────────────────────────────────────────┐
│                   UI Layer                          │
│         (Components, Pages, Layouts)                │
│                      │                              │
│                      ▼                              │
├─────────────────────────────────────────────────────┤
│                 Hooks Layer                         │
│      (useWorkItems, usePayments, useAuth)           │
│                      │                              │
│                      ▼                              │
├─────────────────────────────────────────────────────┤
│               Services Layer                        │
│   (workItemService, paymentService, authService)    │
│                      │                              │
│                      ▼                              │
├─────────────────────────────────────────────────────┤
│                 Data Layer                          │
│         (Supabase Client, API Routes)               │
└─────────────────────────────────────────────────────┘
```

**Strict Rules:**
- Components NEVER call Supabase directly
- All data fetching goes through services or API routes
- Hooks encapsulate business logic and state
- Services handle data transformation and API calls

### Single Source of Truth Rule

- Business logic must exist in ONE place only (service layer)
- No duplicated logic across pages or components
- If logic is reused twice, extract it to a service or hook
- Constants, enums, and type definitions live in dedicated files
- Never copy-paste logic — abstract it

```typescript
// ❌ WRONG: Same calculation in two places
// pages/work/page.tsx
const total = items.reduce((sum, i) => sum + i.cost, 0);

// pages/payments/page.tsx
const total = items.reduce((sum, i) => sum + i.cost, 0);

// ✅ CORRECT: Single source in service
// services/work-item.service.ts
export const calculateTotal = (items: WorkItem[]) => 
  items.reduce((sum, i) => sum + (i.cost ?? 0), 0);

// Then import and use everywhere
import { calculateTotal } from '@/services/work-item.service';
```

### Directory Structure

```
arhaval-dashboard/
├── src/
│   ├── app/                    # Next.js App Router
│   │   ├── (auth)/             # Auth routes (login)
│   │   ├── (dashboard)/        # Protected dashboard routes
│   │   │   ├── layout.tsx      # Dashboard layout (Sidebar + Header)
│   │   │   ├── page.tsx        # Dashboard home
│   │   │   ├── team/           # Team management
│   │   │   ├── work/           # Work items (STREAM, VOICE, EDIT)
│   │   │   ├── payments/       # Payment processing
│   │   │   ├── finance/        # Financial ledger
│   │   │   ├── social/         # Social media stats
│   │   ├── api/                # API routes
│   │   └── layout.tsx          # Root layout
│   │
│   ├── components/
│   │   ├── ui/                 # Base UI primitives (MANDATORY)
│   │   ├── forms/              # Form components with validation
│   │   ├── tables/             # Data table components
│   │   ├── charts/             # Chart components
│   │   ├── layout/             # Layout components (Sidebar, Header, PageShell)
│   │   └── [feature]/          # Feature-specific components
│   │
│   ├── lib/
│   │   ├── supabase/
│   │   │   ├── client.ts       # Browser client
│   │   │   ├── server.ts       # Server client
│   │   │   ├── admin.ts        # Admin client (service role)
│   │   │   └── middleware.ts   # Auth middleware
│   │   ├── utils/              # Utility functions
│   │   └── validations/        # Zod schemas
│   │
│   ├── services/               # Data services (NEW)
│   │   ├── work-item.service.ts
│   │   ├── payment.service.ts
│   │   ├── finance.service.ts
│   │   ├── social.service.ts
│   │   └── user.service.ts
│   │
│   ├── hooks/                  # Custom React hooks
│   │   ├── use-work-items.ts
│   │   ├── use-payments.ts
│   │   ├── use-finance.ts
│   │   └── use-auth.ts
│   │
│   ├── types/                  # TypeScript type definitions
│   ├── constants/              # App constants
│   └── styles/
│       └── globals.css         # Global styles + CSS variables
│
├── supabase/
│   ├── migrations/             # Database migrations
│   └── seed.sql                # Seed data
│
├── public/                     # Static assets
├── .env.local                  # Local environment (git-ignored)
├── .env.example                # Environment template
└── CLAUDE.md                   # This file
```

### Service Layer Pattern

```typescript
// src/services/work-item.service.ts

import { createServerClient } from '@/lib/supabase/server';
import type { WorkItem, CreateWorkItemInput } from '@/types';

export const workItemService = {
  async getAll(filters?: WorkItemFilters): Promise<WorkItem[]> {
    const supabase = await createServerClient();
    // Implementation
  },
  
  async getById(id: string): Promise<WorkItem | null> {
    // Implementation
  },
  
  async create(input: CreateWorkItemInput): Promise<WorkItem> {
    // Implementation
  },
  
  async updateStatus(id: string, status: WorkStatus): Promise<WorkItem> {
    // Implementation
  },
};
```

### Hook Pattern

```typescript
// src/hooks/use-work-items.ts

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

export function useWorkItems(filters?: WorkItemFilters) {
  return useQuery({
    queryKey: ['work-items', filters],
    queryFn: () => fetch('/api/work-items?' + new URLSearchParams(filters)),
  });
}

export function useCreateWorkItem() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (input: CreateWorkItemInput) => 
      fetch('/api/work-items', { method: 'POST', body: JSON.stringify(input) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['work-items'] });
    },
  });
}
```

### Database Schema

```sql
-- ENUMS
CREATE TYPE user_role AS ENUM ('ADMIN', 'PUBLISHER', 'EDITOR', 'VOICE');
CREATE TYPE work_type AS ENUM ('STREAM', 'VOICE', 'EDIT');
CREATE TYPE work_status AS ENUM ('DRAFT', 'APPROVED', 'PAID');
CREATE TYPE content_length AS ENUM ('SHORT', 'LONG');
CREATE TYPE transaction_type AS ENUM ('INCOME', 'EXPENSE');

-- USERS (managed by admin, no self-registration)
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  role user_role NOT NULL,
  avatar_url TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- WORK ITEMS (all work tracked here)
CREATE TABLE work_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  work_type work_type NOT NULL,
  status work_status DEFAULT 'DRAFT',
  
  -- Common fields
  work_date DATE NOT NULL,
  cost DECIMAL(10,2),
  notes TEXT,
  
  -- STREAM specific
  match_name TEXT,
  duration_minutes INTEGER,
  
  -- VOICE/EDIT specific
  content_name TEXT,
  content_length content_length,
  
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- PAYMENTS (created when work items marked as paid)
CREATE TABLE payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  amount DECIMAL(10,2) NOT NULL,
  payment_date DATE NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- PAYMENT_ITEMS (links payments to work items)
CREATE TABLE payment_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id UUID REFERENCES payments(id) ON DELETE CASCADE,
  work_item_id UUID REFERENCES work_items(id) ON DELETE CASCADE
);

-- FINANCIAL TRANSACTIONS (income/expense ledger)
CREATE TABLE transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type transaction_type NOT NULL,
  category TEXT NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  description TEXT,
  transaction_date DATE NOT NULL,
  
  -- Optional link to payment (for team expenses)
  payment_id UUID REFERENCES payments(id) ON DELETE SET NULL,
  
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- SOCIAL MEDIA STATS (period-based, not content-based)
CREATE TABLE social_stats (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  platform TEXT NOT NULL, -- 'twitch', 'youtube', 'instagram', 'x'
  period_type TEXT NOT NULL, -- 'weekly', 'monthly'
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  
  -- Metrics (flexible JSON for platform differences)
  metrics JSONB NOT NULL DEFAULT '{}',
  
  is_manual BOOLEAN DEFAULT false, -- true for Instagram/X
  created_at TIMESTAMPTZ DEFAULT NOW(),
  
  UNIQUE(platform, period_type, period_start)
);

-- ADVANCES (team advances)
CREATE TABLE advances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  amount DECIMAL(10,2) NOT NULL,
  advance_date DATE NOT NULL,
  notes TEXT,
  is_settled BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_work_items_user ON work_items(user_id);
CREATE INDEX idx_work_items_status ON work_items(status);
CREATE INDEX idx_work_items_date ON work_items(work_date);
CREATE INDEX idx_payments_user ON payments(user_id);
CREATE INDEX idx_transactions_date ON transactions(transaction_date);
CREATE INDEX idx_transactions_type ON transactions(type);
CREATE INDEX idx_social_stats_platform ON social_stats(platform, period_start);
```

---

## Security (Enforced)

### Authentication & Authorization

Every protected action MUST verify:
1. User is authenticated
2. User has required role
3. User has permission for the specific resource

```typescript
// Required pattern for all API routes
export async function POST(request: Request) {
  const supabase = await createServerClient();
  
  // 1. Verify authentication
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }
  
  // 2. Get user role from database
  const { data: dbUser } = await supabase
    .from('users')
    .select('role')
    .eq('id', user.id)
    .single();
  
  // 3. Check role permission
  if (dbUser?.role !== 'ADMIN') {
    return Response.json({ error: 'Forbidden' }, { status: 403 });
  }
  
  // 4. Validate input
  const body = await request.json();
  const result = schema.safeParse(body);
  if (!result.success) {
    return Response.json({ error: result.error.flatten() }, { status: 400 });
  }
  
  // Process request...
}
```

### Security Rules

| Rule | Requirement |
|------|-------------|
| Auth Check | Every API route MUST verify authentication |
| Role Check | Every sensitive action MUST verify role |
| Input Validation | Every API route MUST validate with Zod |
| RLS | Supabase RLS MUST be enabled and configured |
| Secrets | NO secrets in client-side code |
| Environment | ALL secrets in environment variables |

### Row Level Security (RLS)

Assume RLS is ALWAYS active. Write queries accordingly:

```sql
-- Example RLS policies
ALTER TABLE work_items ENABLE ROW LEVEL SECURITY;

-- Users can view their own work items
CREATE POLICY "Users view own work items" ON work_items
  FOR SELECT USING (auth.uid() = user_id);

-- Admins can view all work items
CREATE POLICY "Admins view all work items" ON work_items
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM users 
      WHERE id = auth.uid() AND role = 'ADMIN'
    )
  );
```

### User Roles & Permissions

| Action | Admin | Publisher | Editor | Voice |
|--------|-------|-----------|--------|-------|
| View Dashboard | ✓ | ✓ | ✓ | ✓ |
| View Own Work | ✓ | ✓ | ✓ | ✓ |
| View All Work | ✓ | ✗ | ✗ | ✗ |
| Create Work Item | ✓ | ✓ (STREAM, VOICE) | ✓ (EDIT) | ✓ (VOICE) |
| Edit Work Cost | ✓ | ✗ | ✗ | ✗ |
| Approve Work | ✓ | ✗ | ✗ | ✗ |
| Process Payments | ✓ | ✗ | ✗ | ✗ |
| View Finance | ✓ | ✗ | ✗ | ✗ |
| Manage Users | ✓ | ✗ | ✗ | ✗ |
| Enter Social Stats | ✓ | ✗ | ✗ | ✗ |
| Generate Reports | ✓ | ✗ | ✗ | ✗ |

---

## Performance (Enforced)

### Rendering Strategy

| Scenario | Strategy |
|----------|----------|
| Default | Server Components |
| User interaction needed | Client Components with `'use client'` |
| Real-time data | Client Components with React Query |
| Static content | Server Components with caching |

### Mandatory Performance Rules

| Rule | Implementation |
|------|----------------|
| Server Components | Use by default, `'use client'` only when necessary |
| Pagination | ALL tables must paginate (20 items/page default) |
| Lazy Loading | Heavy modules (charts, modals, PDF) must be lazy loaded |
| Re-renders | Minimize with `useMemo`, `useCallback`, proper deps |
| Images | Always use `next/image` with proper sizing |
| Queries | Index all frequently queried columns |
| Realtime | Use Supabase realtime ONLY where necessary |

### Data Fetching Pattern

```typescript
// Server Component (preferred)
async function WorkItemsPage() {
  const items = await workItemService.getAll();
  return <WorkItemsTable data={items} />;
}

// Client Component (when needed)
'use client';

function WorkItemsTable({ initialData }) {
  const { data, isLoading } = useWorkItems({ 
    initialData,
    refetchInterval: 30000  // Only if real-time needed
  });
  
  return <DataTable data={data} />;
}
```

### Lazy Loading Pattern

```typescript
import dynamic from 'next/dynamic';

// Lazy load heavy components
const Chart = dynamic(() => import('@/components/charts/Chart'), {
  loading: () => <ChartSkeleton />,
  ssr: false
});

const PDFGenerator = dynamic(() => import('@/components/PDFGenerator'), {
  loading: () => <Spinner />,
  ssr: false
});
```

---

## Coding Standards

### TypeScript

```typescript
// Always use explicit types, never `any`
// Use interfaces for objects, types for unions/primitives

interface WorkItem {
  id: string;
  userId: string;
  workType: 'STREAM' | 'VOICE' | 'EDIT';
  status: 'DRAFT' | 'APPROVED' | 'PAID';
  workDate: Date;
  cost: number | null;
}

// Use Zod for runtime validation
const workItemSchema = z.object({
  workType: z.enum(['STREAM', 'VOICE', 'EDIT']),
  workDate: z.coerce.date(),
  cost: z.number().positive().optional(),
});
```

### Component Patterns

```typescript
// Server Components by default (no 'use client' unless needed)
// Co-locate related files

// src/components/work/WorkItemCard.tsx
interface WorkItemCardProps {
  item: WorkItem;
  onStatusChange?: (id: string, status: WorkStatus) => void;
}

export function WorkItemCard({ item, onStatusChange }: WorkItemCardProps) {
  // Implementation
}

// Use composition over prop drilling
// Extract hooks for complex state logic
// Keep components under 150 lines
```

### Error Handling

```typescript
// Use custom error classes
class AppError extends Error {
  constructor(
    message: string,
    public code: string,
    public status: number = 400
  ) {
    super(message);
  }
}

// Wrap async operations
async function safeAsync<T>(
  promise: Promise<T>
): Promise<[T, null] | [null, Error]> {
  try {
    return [await promise, null];
  } catch (error) {
    return [null, error as Error];
  }
}
```

---

## Environment Variables

```bash
# .env.local (NEVER commit this file)

# Supabase
NEXT_PUBLIC_SUPABASE_URL=your-project-url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# App
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Optional: External APIs
TWITCH_CLIENT_ID=
TWITCH_CLIENT_SECRET=
YOUTUBE_API_KEY=
```

---

## Key Business Logic

### Kaldırılan modüller (2026-12-16)

Maçlar/Turnuva (cs2, DatHost), OBS Overlay, Haftalık Program ve Nakit Akışı sayfaları silindi; kod git geçmişinde, tabloları (`cs2_*`, `dathost_*`, `weekly_schedule`, `special_posts`) veritabanında durur. Raporlar sayfası (`/reports`, aylık/haftalık) 2026-12-18'de kullanılmadığı için kaldırıldı; `role_access`'teki `reports` satırları zararsızdır. Nakit Akışı'nın işi Finans'taki Borç / Alacak kartlarında: "Alacak ekle" ve "Gider ekle" (`finance/add-entry-modal.tsx`).

### Menü: konu başına tek satır

Bir konunun sayfaları menüde tek satırdır, aralarında sekmeyle geçilir. Sekmeler `src/constants/hub-tabs.ts` (`MONEY_TABS`, `TEAM_TABS`), menüdeki karşılığı `nav-config.ts`'te `hub`. Ana sayfayı göremeyen rolde sekme kendi satırıyla görünür (yayıncının "Ödemelerim"i). Yeni sayfa önce mevcut bir konunun sekmesi olmalı; yeni menü satırı son çaredir.

### Görsel Stüdyosu (sosyal medya şablonları)

`/gorsel-studyosu` sayfası Arhaval'ın onaylı post şablonlarını doldurup indirir. Ayrıntılar ve tasarım kuralları: `gorsel/BENIOKU.md`.

- Şablonlar ve varlıklar `gorsel/` klasöründedir (public değil). Önizleme `/api/gorsel/varlik`, indirme `/api/gorsel/render` üzerinden yapılır. İkisi de `visual-studio` sayfa yetkisini ister.
- Önizleme ve sunucu çizimi AYNI HTML'i kullanır. Tasarım değişikliği yalnızca şablonda yapılır; panel bileşenleri tasarım bilmez.
- Şablonun denetim listesi (`window.CHECK.uyarilar`) boş değilse dosya teslim edilmez. Bu kural gevşetilmez.
- Maç sonucu carousel'ı 3 sayfadır: sonuç + istatistik (`mac-sonucu.html`) + kapanış (`kapanis.html`, sabit marka sayfası). Panelde "Düzelt" yazıyı ve logoyu yalnız o post için değiştirir; arhaval.com'a yazılmaz, takım rengi şablona girmez.
- Yaklaşan maçlar arhaval.com'dan gelir (`/api/gorsel/yaklasan-maclar`, tahmin reposu) ve TARAYICIDAN okunur (arhaval.com'un Vercel Firewall'u sunucu isteğini 429 ile kesiyor). Ekip paylaşacağı maçı seçer, form kendiliğinden dolar. Eşleştirme, saat, turnuva yazımı ve kontrol notları `src/lib/gorsel/arhaval-mac.ts` içinde (testi: `scripts/check-gorsel-mac.ts`).
- **Maç sonucu + istatistik** carousel'ı biten maçlardan (`/api/gorsel/biten-maclar`, tahmin reposu) kendiliğinden dolar; ekip yalnız kapak fotoğrafını yükler. Sunucu hizayı ölçerek yapar (`src/lib/gorsel/hiza.ts`, hata ≤ 0,25 px). Testi: `scripts/check-gorsel-sonuc.ts`.
- Claude Code'dan üretim: `pnpm gorsel ...` (skill: `.claude/skills/gorsel-studyosu`). Panelle aynı şablon ve aynı çizim hattı.
- Sunucu çizimi: Chromium 2x, GPU taklidi kapalı (bellek < 1 GB) → `src/lib/gorsel/birlestir.ts` (1080 çıktıda mitchell küçültme, keskinleştirme YOK — yazı ve logo kenarında hale bırakıyordu; zemine birleştirme). Maç sonucu varsayılan olarak HD (2160×2880) iner. Görsel hiçbir zaman kaynağından büyük gösterilmez.

### İçerik Panosu (`/icerik-plani`)

Fikirden yayına 7 aşama: Fikirler → Metin hazırlanıyor → Metin hazır → Çekim planlandı → Kurguda → Yayına hazır → Yayınlandı. Görünümler: Pano, Liste, Takvim (6 hafta; uzun videosuz hafta işaretli), Arşiv. Panonun üstündeki "Sıra sende" seslendiren ve kurgucuya düşen kartlardır (`myTurn`).

- Kurallar TEK yerde: `src/lib/content-board.ts` (taşıma, filtre, metin havuzu, ücret). İstemci de sunucu da oradan okur. Testler: `check:content-board`, `check:content-board-sql` (migration'ı bellekteki Postgres'te sınar).
- Aşama `content_queue.stage`'dir. `status` ve `has_*` eski alanlardır; `sync_content_stage` tetikleyicisi eşler, yeni kod yazmaz.
- Seslendirme aşama değil, karttaki `voice_status`'tur. Ücret taslağı kartı taşıyana değil `voiced_by` / `edited_by`'a açılır; `work_items (content_queue_id, work_type)` tekildir, mükerrer ücreti veritabanı reddeder.
- İçerik türü `content_queue.category`'dir (sabit kod: HIKAYE, HABER…); liste `KIND_OPTIONS`. Yeni tür oraya bir satırdır, kullanılmış kod değiştirilmez. Format (`content_type`), güncellik, çekim türü ve öncelikten bağımsızdır; "Metin hazır"a geçerken zorunludur, çizgiyi geçmiş eski kartlarda değildir.
- Seslendirme metni yalnız `saveText` ile yazılır (`text_version` eşleşmezse yazmaz). Eski metinler `content_text_versions`'ta.
- Çekim türü adları: STOK = "Yalnız ses", STUDYO = "Stüdyo çekimi", HIBRIT = "Çekim + stok".
- Fikir Havuzu'ndaki "Bu haftanın konuları" açık fikirleri son bir yılın izlenmesine göre sıralar (`src/lib/topic-suggest.ts`, `check:topic-suggest`). "Metin yaz" İçerik Motoru'nu fikirle dolu açar.
- "Kaç gündür bekliyor" `stage_changed_at`'ten hesaplanır; `updated_at` otomatik kayıtla sürekli tazelenir.
- Kart ↔ video bağı `content_publications`'tadır (kart × platform tekil). Elle girilmeyen bağı her sabah `content-insights` cron'u kurar (`src/services/content-match.service.ts`, kurallar `src/lib/content-match.ts`, `check:content-match`): Instagram'da kart metni Reels dökümüyle sıralı üç kelimelik parçalarla eşlenir (≥ 0,35; aynı metnin birden çok paylaşımında en çok izlenen, deneme Reels'i değil), YouTube Shorts Reels'in ikizidir (süre ±1,5 sn, yayın ±3 gün). Elle girilen bağın üstüne yazılmaz, bir video iki karta bağlanmaz.
- Kartın "Sonuç" kutusu (yalnız yönetici) bağlı videoların izlenmesini, katını, ilk 3 sn'de geçenleri ve izlenen yüzdeyi gösterir.
- Kartta "Motor'la yaz" (yalnız yönetici): taslak kartın metninden ya da fikrinden, format türünden, süre formatından gelir; yazış Motor'da da kayıt açar (`src/services/ai-engine.generate.ts`, Motor sayfasıyla aynı yol). "Metne koy" eski metni sürüm olarak saklar (`applyMotorText`).

### Ne tutuyor? (`/icerik-performansi`, ilk sekme)

Son bir yılın YouTube ve Instagram içeriklerinden (14 günden yeni ve canlı yayın hariç) tutan / tutmayan konu, tür ve formatlar. Her içeriğin izlenmesi kendi formatının ortancasına bölünür (kat); grubun katı içeriklerinin ortancasıdır, en az 5 içerik gerekir. Hesap `src/lib/what-works.ts` (`check:what-works`), konu sözlüğü `src/constants/content-topics.ts` — yeni konu oraya bir satırdır. Ek tablo yok; sayfanın zaten çektiği skorlu listelerden hesaplanır.

### Tutar mı? (kartta, yalnız yönetici ve Reels kartı)

Metin yazılırken canlı tahmin: Güçlü / Orta / Riskli ve gerekçeleri (konu katı, giriş merak açıyor mu ya da düz haber mi, giriş ve metin uzunluğu, somut sayı). Model yazıya dökülmüş Reels'lerden kurulur, ek tablo yok. Kurallar `src/lib/content-forecast.ts` (`check:content-forecast`), veri `src/services/content-forecast.service.ts`. İsabet "Ne tutuyor?" sekmesinin altında: her Reels yalnız kendisinden önceki Reels'lerle tahmin edilir (2026-12-19: 48 Reels, Güçlü %83 tuttu, Riskli %28; tahminsiz %50). Görüntü ve kurguyu görmez; puan gerekçesiz gösterilmez.

### İçerik ölçüleri (`content-insights` cron, her sabah 09:40 TR)

İçerik başına giriş ve kurgu ölçüleri `video_performance` / `instagram_media` satırlarına yazılır (migration'lar `20261221`–`20261223`). Instagram: erişim, kaydetme, paylaşım; Reels'te ilk 3 sn'de geçen oranı (`skip_rate`), ortalama ve toplam izlenme süresi, video süresi (dosyanın `mvhd` kutusundan) ve seslendirme dökümü (OpenAI, oyuncu adları `content-topics` sözlüğünden); gönderi/karuselde gelen takipçi ve profil ziyareti (Reels için API vermiyor). YouTube: izlenen yüzde, devam eden izlenme, abone ve izlenme eğrisi (`retention`, her %1). Kurallar `src/lib/content-insights.ts` (`check:content-insights`). İçerik Motoru her üretimde en az ve en çok geçilen açılışları (`hookEvidence`) ve en çok / en az izlenen Reels seslendirmelerinin tam metnini (`scriptEvidence`; sponsor/çekiliş ve ortancanın 0,1 katından az izlenen gösterim dışı paylaşımlar hariç) görür, PROMPT_VERSION v10. Yeni Reels her sabah kendiliğinden eklenir. TikTok ve X içerik bazında ölçülmez (kullanıcı kararı 2026-12-18).

### X Masası (`/social/x`)

Üstte haber masası: solda saat raylı akış (nokta rengi haberin güveni), sağda seçili haber ve atılacak tweet'in X'teki hâli; telefonda haber tam ekran pencerede açılır. Karar verilince sıradaki haber gelir, üstteki çubuktan geri alınır. Altında son ölçülen gün + 14 gün (tweet sayıları günde bir kez, gece ~23:55'te gelir; `measuredDay`), haftanın tweet'i ve konular; tweet listesi yoktur (kullanıcı kararı 2026-12-20).

- Ekran kuralları `src/lib/news-wire.ts` (`check:news-wire`): başlıktaki "[RAKİP ÖNDE]" / "SÖYLENTİ:" işareti, güvenin kısa adı ve açıklaması, tweet uzunluğu (X'in sayımı). Taslağı `src/lib/news-draft.ts` ayrıştırır, sayıları `src/lib/x-desk.ts` hesaplar.
- Akışta yalnız istisna yazılır ("Bekle", "Rakip önce"); haberlerin neredeyse hepsi "paylaş" geldiği için o tekrarlanmaz.
- Haber ↔ tweet bağı `x_posts.news_id` / `news_match`'tedir (`20261227`). Tweet ya da haber gelince kurulur (`src/services/news-match.service.ts`, kurallar `src/lib/news-match.ts`, `check:news-match`): seyrek kelimeler ağır basar, haber tweet'ten en çok 48 saat önce ya da 3 saat sonra gelmiş olmalı, yanıtlar eşleşmez; metin Grok'un değilse haberin ya da tweet'in en ayırt edici adı ikisinde de geçmeli ("HLTV Top 20" kalıbı aynı, oyuncu başka). Kurulan bağa bir daha dokunulmaz; elle koparılan (`rejected`) yeniden bağlanmaz. Bağlama düğmesi yalnız "Girdik"teki, tweet'i bulunamayan haberde çıkar ve hemen bağlar: panelde olmayan tweet X'in oEmbed ucundan okunup sayısız eklenir (`src/lib/x-link.ts`, `source = 'panel'`), sayıları gece dolar. Listeler: Bugün, Dün, Girdik, Girmedik; tweet'i atılan haber kararı ne olursa olsun "Girdik"tedir, dünden eski olup girilmeyen kendiliğinden "Girmedik"e düşer (`newsIn`, liste ve sayaç aynı kural). Açık duran masa 2 dakikada bir ve öne gelince tazelenir (`useLiveRefresh`). "Haberler işe yarıyor mu" en az 10'ar tweet birikmeden sonuç sayılmaz.
- Masa kendi tweet'lerimizden öğrenir (`src/lib/x-forecast.ts`, `check:x-forecast`; ek tablo yok, son bir yıldan her açılışta hesaplanır): kelime ve anlatım özelliklerinin geçmiş katından haber puanı. Seviye son 150 haberin kendi arasındadır (üst / orta / alt üçte bir); mutlak sınır her habere "güçlü" diyordu. "Önce bunlar" en çok 3 taze (36 saat) öne çıkan haberdir. Sınamada üst sıra ayrıldı (%79 tuttu), orta ile alt ayrılmadı (%47 / %52): alt sıraya uyarı rengi verilmez (2026-12-25).
- Gün içi tweet: `POST /api/ingest/x-son` (Grok, saat başı) yalnız yeni tweet'i sayısız ekler (`source = 'gunduz'`) ve bağlar; girilen haber geceyi beklemeden "Bugün"den düşer. Sayılar yine gece `x-posts` ile gelir.
- Kopya haber: 48 saat içinde gelmiş bir haberin aynısı (`copyOf`, 118 haberde 7 kopya, yanlış yakalama yok) silinmez, `news_decision = 'skip'` + `news_decided_by = NULL` ile "Girmedik"e geçer, bildirim gitmez. Söylenti kesinleşirse yeni haberdir.
- Grok'a geri bildirim: `GET /api/ingest/ogrenilenler` (INGEST_TOKEN) tutan / tutmayan konu, anlatım ve örnek tweet'leri, bir de son 72 saatin haber başlıklarını ve tweet'lerini (yeniden getirmesin diye) verir (`src/services/x-feedback.service.ts`). Ekip, karar ve para bilgisi buraya girmez.
- Çekiliş tweet'i (`isGiveaway`, `x-desk.ts`) gün toplamında kalır ama günün değerlendirmesine, katlara ve öğrenmeye girmez; grafiğin altında "Çekiliş" notu kendiliğinden yazar.
- Bildirim `?acik=<id>` ile gelir; haber listede olmasa da açılır. "X'te yaz" X'in gönderi penceresini açar, panel kendisi paylaşmaz; yönetici basınca haber "Girdik"e geçer, "Bugün"den düşer. Karar, "Metin yaz" ve "Havuza al" yalnız yöneticidedir.

### Zamanlanmış görevler

`vercel.json`. Instagram gönderileri `instagram-sync` ile, sponsor taksiti hatırlatması `sponsor-reminder` ile her sabah çalışır. Instagram sabah özeti `instagram-daily` (10:00 TR): dünün görüntülenme/beğeni/yorumu ve haftalık 300–500 bin hedefine göre durum (`src/lib/instagram-goal.ts`). Pazar 20:00 TR `weekly-entry-reminder`: TikTok, X ve Kick sayıları `/social/haftalik` sayfasından girilir (her bilgisayar ve telefondan; Kick yayınları satır satır, ortalama süreyle ağırlıklı). Hatırlatma takvimi `src/lib/sponsor-reminders.ts`: 3 gün önce, vade günü, ertesi gün, sonra pazartesileri. Her gün tekrarlanan bildirim eklenmez.

### Work Item Flow

```
1. Team member creates WorkItem (status: DRAFT)
2. Admin reviews and sets cost (status: APPROVED)
3. Admin selects approved items for payment
4. Payment created → WorkItems status: PAID
5. Transaction record created (type: EXPENSE)
6. Only PAID items appear in financial reports
```

### Toplu onay ve ödeme (`/payments`, "Ödenecekler")

Yönetici kişi seçer, işleri işaretler, eksik ücreti yazar; "Yalnız onayla" ya da "Onayla ve öde".

- Kurallar `src/lib/payables.ts`'te (`check:payables`); sunucu `settleWorkItems` seçimi güncel kayıtla karşılaştırır, tek satır uymuyorsa hiçbirini işlemez.
- İş "Ödendi"ye YALNIZ ödeme kaydıyla geçer (`rpc_mark_payment_paid`); elle geçirilen iş gider defterine düşmüyordu.
- Ödeme tamamlanınca deftere `payment_id`'li gider satırı da yazılır. Kişinin toplamında ikisi birden sayılmaz.
- Üç ödeme işlevi çağıranı oturumdan doğrular (`20261219_payment_rpc_guard.sql`, `check:payment-sql`).
- Bütün roller kendi işini ve ödemesini görür; `bill_amount` ve kâr çalışan ekranına girmez.

### Payment Processing

```typescript
async function processPayment(userId: string, workItemIds: string[]) {
  // 1. Validate all items are APPROVED and belong to user
  // 2. Calculate total amount
  // 3. Create Payment record
  // 4. Create PaymentItems linking payment to work items
  // 5. Update WorkItems status to PAID
  // 6. Create Transaction record (EXPENSE)
  // All in a single transaction
}
```

### Financial Rules

- Only PAID work items create expenses
- Manual income/expenses can be added independently
- Advances are tracked separately from payments
- Monthly filtering for all financial views
- Categories: Team Payments, Advances, Operations, Equipment, Other

---

## Commands

```bash
# Development
npm run dev              # Start dev server (localhost:3000)
npm run build            # Production build
npm run start            # Start production server
npm run lint             # ESLint check
npm run type-check       # TypeScript check

# Database
npx supabase db push     # Push migrations
npx supabase db reset    # Reset and re-seed
npx supabase gen types   # Generate TypeScript types

# Testing
npm run test             # Run tests
npm run test:e2e         # E2E tests with Playwright
```

---

## Module Implementation Order

1. **Auth & Layout** - Login, protected routes, sidebar navigation, PageShell
2. **UI Primitives** - Button, Input, Card, Table, Dialog, Badge components
3. **Team Management** - User CRUD (admin only)
4. **Work Items** - Create, list, filter, status management
5. **Payments** - Selection interface, payment processing
6. **Finance** - Ledger, manual entries, filtering
7. **Social Stats** - Data entry, charts, period comparison
8. **Reports** - PDF generation with jsPDF or react-pdf

---

## Prohibited Patterns

### Code Quality
- ❌ `any` type in TypeScript
- ❌ Console.log in production code
- ❌ Inline styles (use Tailwind classes)
- ❌ Direct DOM manipulation
- ❌ Unhandled promise rejections
- ❌ Hardcoded credentials or URLs
- ❌ Components over 200 lines
- ❌ Nested ternaries beyond 2 levels
- ❌ Magic numbers without constants
- ❌ Commented-out code blocks

### Architecture
- ❌ Direct Supabase calls in components
- ❌ Business logic in components
- ❌ API calls without error handling
- ❌ Missing input validation
- ❌ Skipping auth checks

### UI/UX
- ❌ Custom layouts per page
- ❌ Hardcoded colors
- ❌ Inconsistent spacing
- ❌ Missing loading states
- ❌ Missing error states
- ❌ Non-paginated tables

---

## Access Control & Data Validation Rules

### Strict Access Control (Critical)

This system is **private and role-restricted**. Security violations are unacceptable.

#### User Data Isolation

| Data Type | Owner Access | Admin Access | Other Users |
|-----------|--------------|--------------|-------------|
| User Profile | Read/Edit Own | Full Access | ❌ FORBIDDEN |
| Work Items | Read/Edit Own | Full Access | ❌ FORBIDDEN |
| Payments | ❌ Read Only | Full Access | ❌ FORBIDDEN |
| Financial Data | ❌ NO ACCESS | Full Access | ❌ FORBIDDEN |
| Social Stats | ❌ Read Only | Full Access | ❌ FORBIDDEN |

#### Enforcement Rules

- Users must NEVER see, access, query, or modify other users' profiles unless they are ADMIN
- Non-admin users may ONLY view and edit their OWN profile data
- Work items must be visible only to:
  - The user who owns the work item
  - Admins
- Financial data is ADMIN-only
- Payment data is ADMIN-only
- Social media stats editing is ADMIN-only

#### Technical Requirements

```typescript
// EVERY query must include ownership filter for non-admins
const getWorkItems = async (userId: string, role: UserRole) => {
  const query = supabase.from('work_items').select('*');
  
  // Non-admins can ONLY see their own data
  if (role !== 'ADMIN') {
    query.eq('user_id', userId);
  }
  
  return query;
};
```

- Row Level Security (RLS) must be assumed active on ALL tables
- All queries must enforce user ownership filtering
- Never trust client-side role checks alone
- Server-side verification is MANDATORY

### Data Validation (No Empty Data)

#### Form Validation Rules

| Rule | Enforcement |
|------|-------------|
| Required fields | NEVER optional in forms |
| Critical inputs | Validated with Zod |
| Empty submissions | BLOCKED at form level |
| Server validation | MANDATORY even with client validation |
| Incomplete records | NOT ALLOWED in database |

#### Validation Pattern

```typescript
// Client-side (first layer)
const formSchema = z.object({
  workType: z.enum(['STREAM', 'VOICE', 'EDIT']),
  workDate: z.coerce.date(),
  // Required fields - no .optional()
  matchName: z.string().min(1, 'Match name is required'),
});

// Server-side (second layer - MANDATORY)
export async function POST(request: Request) {
  const body = await request.json();
  
  // Re-validate EVERYTHING on server
  const result = formSchema.safeParse(body);
  if (!result.success) {
    return Response.json({ error: result.error.flatten() }, { status: 400 });
  }
  
  // Only proceed with validated data
  const validatedData = result.data;
}
```

### Prohibited Behavior (Zero Tolerance)

These actions are **strictly forbidden** and must be blocked at both UI and API levels:

| Action | Reason | Enforcement |
|--------|--------|-------------|
| User changing own role | Security violation | Hide UI + Block API |
| User assigning cost to own work | Conflict of interest | Hide UI + Block API |
| User marking own work as paid | Financial fraud prevention | Hide UI + Block API |
| Direct DB operations from client | Security + Architecture | Block at code review |
| Accessing other users' data | Privacy violation | RLS + API checks |

#### Implementation

```typescript
// Block self-cost-assignment
export async function updateWorkItemCost(
  workItemId: string, 
  cost: number, 
  currentUserId: string
) {
  const workItem = await getWorkItem(workItemId);
  
  // BLOCK: User cannot set cost on their own work
  if (workItem.user_id === currentUserId) {
    throw new AppError('Cannot set cost on your own work item', 'FORBIDDEN', 403);
  }
  
  // Only admins can set cost (already checked in middleware)
  return updateCost(workItemId, cost);
}

// Block self-payment
export async function markWorkItemAsPaid(
  workItemId: string,
  currentUserId: string
) {
  const workItem = await getWorkItem(workItemId);

  // BLOCK: User cannot mark their own work as paid
  if (workItem.user_id === currentUserId) {
    throw new AppError('Cannot mark your own work as paid', 'FORBIDDEN', 403);
  }

  return processPayment(workItemId);
}
```

---

## Development Workflow (MANDATORY)

### Dev Server Management

When starting the dev server or encountering rendering issues:

```bash
# 1. Kill all node processes
powershell -Command "Get-Process -Name node -ErrorAction SilentlyContinue | Stop-Process -Force"

# 2. Delete .next cache
rm -rf .next

# 3. Start fresh dev server
npm run dev
```

**IMPORTANT:** Always clean `.next` folder when:
- Rendering is stuck or frozen
- Hot reload is not working
- Strange caching issues occur
- After major file structure changes

### Import Rules (MANDATORY)

**NEVER use barrel imports from `@/components/ui`**

```typescript
// ❌ WRONG - Barrel import
import { Button, Input, Select } from '@/components/ui';

// ✅ CORRECT - Direct file imports
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
```

**Reason:** Barrel imports can cause:
- Circular dependency issues
- Slower builds and hot reload
- Missing export errors at runtime
- Rendering stuck on page load

### Pre-Build Checklist

Before running `npm run build`:
1. Kill any running dev server
2. Delete `.next` folder
3. Run `npm run build`

```bash
powershell -Command "Get-Process -Name node -ErrorAction SilentlyContinue | Stop-Process -Force"
rm -rf .next
npm run build
```
