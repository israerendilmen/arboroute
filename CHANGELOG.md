# Changelog

All notable changes to **ArboRoute** are documented in this file.

## [1.0.0] - 2027-01-01

### Added
- **AsyncAPI 2.x & 3.0 Importer** — Parse event-driven channels/operations (`send`/`receive`, `publish`/`subscribe`), extract payload examples, and automatically infer async `publishes` edges.
- **HAR (HTTP Archive) Traffic Importer** — Drop Chrome/Firefox DevTools `.har` files to map real API traffic: skips static assets, normalizes numeric/UUID path segments, computes average latency (`avgLatencyMs`), strips auth secret values while preserving auth scheme, and deduplicates routes.
- **Go (`net/http`) Code Snippets** — Copy idiomatic Go client code (plus Gorilla WebSocket guidance for `WS` routes) alongside `cURL`, `Fetch TS`, `Axios`, and `Python`.
- **Formula-Safe CSV Project Matrix Export** — Export the project-to-endpoint matrix to `.csv` with spreadsheet formula-injection neutralization.
- **Project Matrix Deprecated Filter** — Toggle `Only deprecated in use` to isolate endpoints requiring urgent migration.
- **Architecture Audit Markdown Export** — One-click `Copy Audit Report (MD)` button for PR/governance reviews.
- **Edge & Workspace Details Editors** — Edit existing inter-endpoint connections directly from the Inspector, and edit workspace name/version/description from the top bar or `⌘K` palette.
- **Status Filter & Branch List Actions** — Filter across Studio by endpoint status (`active`, `beta`, `deprecated`, `planned`), expand/collapse all services, and add endpoints straight into any service group.

### Fixed & Hardened
- Fixed Python snippet generator emitting invalid JSON literals (`true`/`false`/`null`) instead of `True`/`False`/`None`.
- Auto-remediated dangling `serviceId` references in `validateApiTreeDocument`.
- Enforced `DOCUMENT_LIMITS` (`maxServices`, `maxEndpoints`) across OpenAPI, Postman, cURL, GraphQL, AsyncAPI, and HAR importers.
- Added max recursion depth guard (`16`) to Postman nested folder traversal.
- Normalized trailing slashes in Topology Diff keys to avoid false breaking removals.
- Fixed stale baseline selection when switching active presets in Diff view and localized remaining hardcoded labels (Navbar theme `aria-label`, Diff badges/prefixes).

## [0.9.0] - 2026-12-27

### Added
- Interactive **Flow Stepper HUD** for stepping through downstream dependency chains on the canvas.
- **Endpoint Tags** editing, clickable `#tag` chips, and tag filtering.
- **Presentation Mode (`F`)** and canvas zoom shortcuts (`+`/`-`/`0`).
- **OpenAPI 3.1 YAML** and **2x Retina PNG** client-side export.
- One-click **Fix / Edit** on Audit findings, live **JSON validator/formatter**, duplicate-edge guard, live `#tree=...` `hashchange` listener, and **Copy README Badge**.
- Rebranded from ApiTree to **ArboRoute** with upgraded `1280×720` hero banner, GitHub Actions CI, and Issue/PR templates.

## [0.7.0] - 2026-12-27

### Added
- Multi-language code snippets (`cURL`, `Fetch TS`, `Axios`, `Python`), TypeScript SDK route types export, SVG diagram export, interactive Mini-Map, FinBank Open Banking preset, API coverage metrics, Drag-and-Drop import, and Keyboard Shortcuts modal (`?`).
