# IPSRS Automated Audit Report

Generated: 2026-12-06T04:12:33.009Z
Commit: local

## Result: ✅ PASSED

## Checklist
- [x] **PASS** — JavaScript syntax
  - 19 frontend JS files checked
- [x] **PASS** — HTML asset references
  - All local script/style references resolve
- [x] **PASS** — Secret exposure scan
  - No exposed service-role key/private-key patterns found in tracked text
- [x] **PASS** — app.js cache-version consistency
  - All index.html app.js references use the same cache version: 20261206-NO-FLICKER1
- [x] **PASS** — Migration timestamp uniqueness
  - 81 migration files checked
- [ ] **INFO** — Changed-file impact scan
  - .github/workflows/sync-production-schema.yml
- [x] **PASS** — Deferred navigation race gate
  - Lazy page mounting is guarded before DOM activation
- [x] **PASS** — Area picker browse-vs-select regression
  - Browsing group headings keeps AreaKerja empty; choosing an item commits the selection
- [x] **PASS** — Modal close field-color refresh
  - Custom modal close paths can explicitly refresh field color state
- [x] **PASS** — LHI reset restores KA login form
  - Original login markup is captured before block overlay and restored after valid reset; KA-only guard remains enabled
- [x] **PASS** — LOCK gate self-test
  - Synthetic DASH LOCKED file change is detected; STABLE_CANDIDATE files are excluded
- [x] **PASS** — LOCK register gate
  - No LOCKED protected files changed
- [x] **PASS** — Protected Pelapor/No LK contract
  - Pelapor/No LK markup and control functions are present
- [x] **PASS** — SPMU field contract
  - All 5 SPMU data fields are present and mapped frontend -> required-fields -> API
- [x] **PASS** — SPMU empty selector contract
  - Empty UNIT/SPARE selectors contain no placeholder helper text
- [x] **PASS** — SPMU selected data-only contract
  - Filled SPMU content omits UNIT/SPARE labels
- [x] **PASS** — SPMU compact-size contract
  - Final SPMU CSS enforces 38px controls across categories
- [x] **PASS** — SPMU dual-side independent state
  - UNIT and SPARE PART / MATERIAL have independent state and payload fields; an empty side keeps its selectable button.
- [x] **PASS** — SPMU no cross-side data deletion
  - Switching between sides does not delete the previously saved side.
- [x] **PASS** — SPMU dual-side API mapping
  - Eight independent database fields are mapped in API.
- [x] **PASS** — SPMU choice contract
  - UNIT and SPARE PART / MATERIAL each retain the exact four approved label-value pairs
- [x] **PASS** — SPMU backend status contract
  - Backend accepts exactly the four approved status/source values: BARU, KANIBAL, DARI UNIT / RUANGAN LAIN, LAINNYA
- [x] **PASS** — SPMU same-box UI contract
  - EMPTY state shows two selectors; once any data is saved, one full-width data field remains with an elegant clickable right-side dropdown for SPARE PART / MATERIAL or UNIT
- [x] **PASS** — Page_Input handler contract
  - All simple inline handlers have matching app.js functions
- [x] **PASS** — Cache/version impact gate
  - No changed frontend JS detected
- [ ] **WARN** — Duplicate global function names
  - render: frontend/access-control.js, frontend/js/master-data-management.js, frontend/lhi-discipline-notifications.js
  - check: frontend/dashboard-loading-v2.js, frontend/old-report-reminder.js
  - injectStyles: frontend/export-laporan-excel.js, frontend/js/kategori-modal.js
  - session: frontend/js/master-data-management.js, frontend/js/master-item-review.js
  - ensureModal: frontend/js/master-data-management.js, frontend/js/master-item-review.js
  - close: frontend/js/master-data-management.js, frontend/lhi-discipline-notifications.js, frontend/old-report-reminder.js
  - load: frontend/js/master-data-management.js, frontend/lhi-discipline-notifications.js
  - init: frontend/js/master-item-review.js, frontend/required-fields-ui.js
  - show: frontend/laporan-loading-state.js, frontend/old-report-reminder.js
- [ ] **WARN** — Frontend direct Supabase access
  - frontend/app.js, frontend/index.html, frontend/laporan-fast-v2.js
- [x] **PASS** — Delete Report safety contract
  - KA-only API + soft delete + audit + edit-form button contract detected
- [x] **PASS** — Delete Report RLS contract
  - Soft-delete migration file present: 20260926235410_20260927000000_soft_delete_reports.sql

## Failures
- None

## Warnings
- ⚠️ **Duplicate global function names**: render: frontend/access-control.js, frontend/js/master-data-management.js, frontend/lhi-discipline-notifications.js
check: frontend/dashboard-loading-v2.js, frontend/old-report-reminder.js
injectStyles: frontend/export-laporan-excel.js, frontend/js/kategori-modal.js
session: frontend/js/master-data-management.js, frontend/js/master-item-review.js
ensureModal: frontend/js/master-data-management.js, frontend/js/master-item-review.js
close: frontend/js/master-data-management.js, frontend/lhi-discipline-notifications.js, frontend/old-report-reminder.js
load: frontend/js/master-data-management.js, frontend/lhi-discipline-notifications.js
init: frontend/js/master-item-review.js, frontend/required-fields-ui.js
show: frontend/laporan-loading-state.js, frontend/old-report-reminder.js
- ⚠️ **Frontend direct Supabase access**: frontend/app.js, frontend/index.html, frontend/laporan-fast-v2.js

## Meaning
- PASS: completed without a blocking finding.
- WARN: review required, but does not block deployment.
- FAIL: deployment gate must stop until corrected.