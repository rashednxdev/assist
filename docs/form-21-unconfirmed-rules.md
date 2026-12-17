# Form 21 — rules not confirmed from configuration

Source PDFs (KajerTools Form 21 / Note / Sanction) are **image-only**; text could not be extracted. The following were reverse-engineered from the PRD acceptance totals and should be verified by admin against the applicable প্রজ্ঞাপন / বিধি before production use.

## 1. Income tax rate (যাচাই করা হয়নি)

| Item | Value |
|------|--------|
| Deduction | ব্যক্তি কর্তৃক দেয় আয়কর |
| Basis | `AFTER_VAT` (gross − inclusive VAT of this run) |
| Rate stored | `rate_num` 702242 / `rate_den` 8747826 (≈ **8.027512%**) |
| Amount | ৳7,022.42 |
| Flag | `unverified: true` → UI shows **যাচাই করা হয়নি** |

A clean two-decimal percent on the AFTER_VAT base does **not** reproduce 7,022.42 under HALF_UP paisa rounding. The exact fraction was chosen only to match the published acceptance net payable (৳80,455.84). Replace with the circular rate once confirmed.

## 2. Document wording and layout

Form 21 / Note / Sanction Letter layouts follow the PRD and common TR Form 21 practice. Exact Bangla phrasing, checkbox labels, and accounts-office blocks should be compared visually to the KajerTools PDFs and adjusted if needed.

## 3. Operational code length

Defaults: institution **6** digits, special **7** digits (`FORM21_CONFIG_DEFAULTS`). Confirm against your office’s code policy.

## 4. Certification clause limits

Seed limits (e.g. stationery ৳50,000) are placeholders. Admin must set real thresholds.

## Confirmed by acceptance math

- Inclusive VAT 15% on ৳38,500.00 → ৳5,021.74
- Gross ৳92,500.00; net ৳80,455.84
- Budget: previous ৳10,17,695.00; after ৳11,10,195.00; remaining ৳14,88,89,805.00 vs allocation ৳15,00,00,000.00
