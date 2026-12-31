# Invoicely AI — Premium AI-Powered Mobile-First Invoice Generator

Invoicely AI is a modern, mobile-first SaaS invoice generator built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Supabase**, **OpenAI**, and **@react-pdf/renderer**. Create GST-compliant invoices in seconds via **Manual**, **AI Text**, or **AI Voice** input, preview in A4, download PDFs, and share instantly via WhatsApp, Email, or Native Mobile Share.

---

## Features

- **Mobile-First SaaS UI**: App-like bottom navigation on mobile (`Home`, `Invoices`, prominent `Create`, `Customers`, `Settings`) and full sidebar dashboard on desktop.
- **3 Invoice Creation Modes**:
  - **Manual**: Auto-numbered invoices, saved customer picker, multi-item support, HSN/SAC, discounts, CGST+SGST / IGST, live deterministic calculations, and Amount in Words.
  - **AI Text-to-Invoice**: Natural language extraction into structured JSON with missing-field warnings and mandatory user review before saving.
  - **AI Voice-to-Invoice**: Browser Speech Recognition API (`Ready`, `Listening`, `Processing`, `Draft Ready`) with manual text fallback.
- **AI Description Generator**: Expand short item titles into professional descriptions (Generate / Regenerate / Edit / Use).
- **A4 Preview & PDF Export**: 3 templates (`Classic Blue`, `Modern Minimal`, `Executive Navy`) rendered consistently in browser preview and `@react-pdf/renderer`.
- **Instant Sharing**: Download PDF, WhatsApp Share (Web Share API with file where supported + downloadable PDF fallback), Native Share, Email, Print, and Copy Share Link (`/share/[token]`).
- **Invoice History & Payments**: Search, filter by status/payment/date, duplicate, edit drafts, record partial/full payments, and delete drafts.
- **AI Business Assistant & Payment Reminders**: Query your own invoice database in natural language and generate WhatsApp-ready payment reminders (Upcoming, Due Today, Overdue, Final, Thank-You).
- **Demo Mode**: Works immediately out of the box without Supabase keys (clearly badged as Demo Mode using browser `localStorage`).

---

## Tech Stack

- **Frontend**: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Lucide Icons
- **Backend**: Next.js API Routes + Zod validation + Server-side rate limiting
- **Database & Auth**: Supabase PostgreSQL (with Row Level Security) + Supabase Auth + Supabase Storage
- **AI**: OpenAI API (`gpt-4o-mini` by default, server-side only)
- **PDF**: `@react-pdf/renderer`

---

## Local Installation

1. **Clone & install dependencies**

```bash
npm install
```

2. **Configure environment variables**

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

Edit `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key

OPENAI_API_KEY=sk-your-openai-api-key
OPENAI_MODEL=gpt-4o-mini

NEXT_PUBLIC_APP_URL=http://localhost:3000
```

3. **Run the development server**

```bash
npm run dev
```

Open `http://localhost:3000`. If Supabase keys are not set yet, click **Try Interactive Demo Mode** to test all features locally.

---

## Supabase Setup & Database Migrations

1. Create a new project in [Supabase](https://supabase.com).
2. Open **SQL Editor** in your Supabase Dashboard.
3. Copy the entire contents of [`supabase/migrations/001_initial_schema.sql`](./supabase/migrations/001_initial_schema.sql) and run it.
   This creates:
   - `profiles`, `businesses`, `customers`, `invoice_templates`, `invoices`, `invoice_items`, `invoice_payments`, `ai_usage_logs`
   - Row Level Security (RLS) policies on all tables
   - `handle_new_user()` trigger and `updated_at` triggers
   - `business-assets` and `invoice-pdfs` Storage buckets + policies
   - Default system invoice templates
4. In **Authentication → Providers**, ensure Email/Password is enabled.
5. Copy your Project URL, `anon` key, and `service_role` key into `.env.local`.

---

## Security Highlights

- `OPENAI_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY` are strictly server-only.
- All financial calculations (`subtotal`, `discount_amount`, `taxable_amount`, `cgst_amount`, `sgst_amount`, `igst_amount`, `grand_total`, `amount_in_words`) are recomputed deterministically on the server in `src/lib/invoice-math.ts`.
- Unique `(user_id, invoice_number)` constraint prevents duplicate invoice numbers.
- Finalized invoices store immutable `business_snapshot` and `customer_snapshot` JSONB records so future profile edits never alter historical invoices.
- API routes enforce sliding-window rate limiting via `src/lib/rate-limit.ts`.

---

## Deploying to Vercel

1. Push your repository to GitHub/GitLab/Bitbucket.
2. Import the project in [Vercel](https://vercel.com).
3. Add all environment variables from `.env.example` in **Project Settings → Environment Variables** (set `NEXT_PUBLIC_APP_URL` to your production Vercel URL).
4. Deploy!
