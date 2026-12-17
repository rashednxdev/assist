# Form 21 (ফরম ২১) — setup

Bangla-first TR Form 21 expense bill: masters + wizard + Form 21 / Note / Sanction Letter.

## Prerequisites

- MongoDB (`MONGODB_URI` in `apps/api/.env`)
- Packages built: `pnpm build:packages`
- API + web: `pnpm dev` (web `:3000`, API `:3001`)

## Seed masters (acceptance structure)

```bash
pnpm --filter @ibas/api seed:form21
```

Creates:

| Kind | Sample |
|------|--------|
| Operational code | User-entered free text (not admin master) |
| Economic code | `3257101` with sub-heads সম্মানী / আপ্যায়ন / স্টেশনারি |
| Deduction rules | VAT 15% inclusive (**locked**); IT ≈8.027512% AFTER_VAT (**user_editable**, unverified); SECURITY 0% locked |
| Budget memory | allocation ৳15,00,00,000.00; `opening_spent` = acceptance previous cumulative |
| Clauses | stationery, voucher retention, travel, no personal use |

Full seed (`pnpm seed`) also runs this.

## Setup vs bill (UX)

**Admin:** economic codes (subheads + deduction rates/`user_editable`) + clauses. No op-code master; no allocation/memo on eco.

**User setup:** op code + office etc. (`/form21/user-setup`). **Per eco budget:** allocation + previous cost (`/form21/economic-codes/:id/budget-memory`) owned by the user.

**User — bill (expanded):** economic code + total amount + vouchers only. Rates/budget/token/TIN stay collapsed. Same eco on a later bill pulls budget memory automatically so form + note + sanction fill from setup + this expense.

## URLs

| Role | Path |
|------|------|
| User wizard | `/forms/form-21` |
| Admin hub | `/admin/form-21` |
| API | `/api/v1/form21/*` |

Admin routes require platform admin (`admin` / `system_admin` / super admin). Bill create/preview requires signed-in user.

## Acceptance bill (manual check)

After seed, in the wizard:

1. Op code `123456`
2. Economic `3257101`
3. Rows: সম্মানী 20000.00, আপ্যায়ন 18500.00, স্টেশনারি 54000.00
4. Expect: gross 92500.00; VAT 5021.74; deductions 12044.16; net 80455.84

Unit tests: `pnpm --filter @ibas/shared-types test`

## Money rules

- All amounts stored as **integer paisa**
- Rounding default: **HALF_UP**
- Rates as `rate_num` / `rate_den` (e.g. 15/100)
- Declared gross (optional) must equal voucher sum before finalize

See `docs/form-21-unconfirmed-rules.md` for rules not confirmed from source PDFs.
