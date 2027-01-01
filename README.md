<p align="center">
  <img src="./public/brand/arboroute-banner.png" alt="ArboRoute — Interactive API Branch & Dependency Visualizer" width="100%" />
</p>

# ArboRoute

<p align="center">
  <a href="https://arboroute.vercel.app/studio"><img src="https://img.shields.io/badge/Live_Demo-Studio-0ea5e9?style=for-the-badge" alt="Live Demo" /></a>
  <a href="https://github.com/israerendilmen/arboroute/actions/workflows/ci.yml"><img src="https://github.com/israerendilmen/arboroute/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-Apache--2.0-10b981?style=for-the-badge" alt="License Apache-2.0" /></a>
  <img src="https://img.shields.io/badge/Next.js-16-000000?style=for-the-badge&logo=next.js" alt="Next.js 16" />
  <img src="https://img.shields.io/badge/TypeScript-Strict-3178c6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Backend-Zero-8b5cf6?style=for-the-badge" alt="Zero Backend" />
</p>

Open-source interactive visualizer for **API branches**, **endpoint purposes & dependencies**, **architecture health audits**, **topology diffs**, **multi-language code snippets**, and **connected project impact**.

Map your company's or your own services in one place: see which endpoint calls or triggers another, what each route does, spot deprecated endpoints still in active use, diff breaking changes before release, copy ready-to-run client snippets, and know exactly which web, mobile, worker, or partner projects are affected.

- **Live Demo:** https://arboroute.vercel.app
- **Studio:** https://arboroute.vercel.app/studio
- **Repository:** https://github.com/israerendilmen/arboroute
- **License:** Apache-2.0 (see [LICENSE](./LICENSE) & [NOTICE](./NOTICE))
- **Security:** See [SECURITY.md](./SECURITY.md)
- **Stack:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Vercel Analytics & Speed Insights

## Features

- **3-Zone Interactive Topology Canvas (`/studio`)** — Visualize API Services, nested Endpoint Branches, inter-endpoint dependencies (`calls`, `triggers`, `authenticates`, `reads-from`, `publishes`), and Connected Projects with pan, zoom, fit-to-view, **interactive Mini-Map**, relation-filter legend, **tag filtering**, **step-by-step animated Flow Trace HUD**, **Presentation Mode (`F`)**, double-click quick edit, quick **SVG & 2x Retina PNG download**, and click-to-highlight blast radius.
- **Branch List & Project Matrix Views** — Inspect routes as a collapsible hierarchy grouped by service (with **Expand/Collapse All**, quick **+ Add Endpoint**, and clickable `#tag` chips) or manage project-to-endpoint links in a matrix with **Only deprecated in use** filtering and **formula-safe CSV export**.
- **Architecture Health Audit, Quick-Fix & Breaking-Change Simulator** — Real-time `0–100` score & letter grade (`A–F`), **project & documentation coverage bars**, HTTP method / auth posture breakdowns, automated governance checks, **one-click Fix / Edit** directly from findings, copyable **Audit Report (Markdown)**, and **Migration Checklist (Markdown)**.
- **API Topology Diff & PR Changelog** — Compare any baseline preset, saved workspace, or pasted spec (OpenAPI JSON/YAML, AsyncAPI 2/3, HAR, Postman, GraphQL, cURL, ArboRoute JSON) against your active workspace to detect breaking removals, auth tightening, deprecations, and impacted projects. Copy a PR-ready Markdown diff report in one click.
- **Code Snippets & TypeScript Types** — Copy shell-safe **`cURL`**, **`Fetch TS`**, **`Axios`**, **`Python requests`** (with proper `True`/`False`/`None` serialization), and **`Go net/http`** snippets (plus WebSocket examples) directly inside the Endpoint Inspector, and export typed **TypeScript SDK route catalogs (`-types.ts`)**.
- **Power-User Studio Workflow** — `⌘K` / `Ctrl+K` Command Palette, **`?` Keyboard Shortcuts modal**, **status & tag filters**, **Edge & Workspace Details editors**, **live JSON syntax validator & formatter**, **duplicate edge guard**, **Drag-and-Drop file import**, full **Undo / Redo** history (`⌘Z` / `⌘⇧Z`), bounded multi-workspace local persistence (25 custom workspaces max) with inline rename / duplicate / delete, non-blocking confirm dialogs, undo toasts, and live **`#tree=...` Shareable URLs** (`hashchange`-aware).
- **4 Built-in Architecture Presets** — Explore **Acme Commerce Cloud**, **PulsePay Payments API**, **NovaAI Platform**, and **FinBank Open Banking (PSD2)** right away.
- **Multi-Format Import & Export**
  - **Import:** OpenAPI 3.0/3.1 (**JSON & YAML** with webhook & example extraction), Swagger 2.0, **AsyncAPI 2.x / 3.0**, **HAR (DevTools HTTP Archive)** with dynamic path normalization & real avg latency, **Postman Collection v2.1 JSON**, **GraphQL SDL** (`Query`/`Mutation`/`Subscription`, linear brace-safe parser), **cURL command(s)**, or native ArboRoute JSON.
  - **Export:** ArboRoute JSON, **OpenAPI 3.1 (JSON & YAML)**, **CSV Project Matrix**, **TypeScript Types (`.ts`)**, standalone **SVG Vector** (Dark/Light, XML-escaped), **2x Retina PNG**, **Mermaid `flowchart LR`**, full **Markdown Architecture Catalog (`API_ARCHITECTURE.md`)**, **Audit Report (MD)**, and **copyable README Badges** linking straight to your live `#tree=...` snapshot.
- **Security Hardened & Local-First** — Zero backend storage, strict HTTP security headers (`Content-Security-Policy`, `HSTS`, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `COOP`, `CORP`, `Permissions-Policy`), URL protocol, download filename, & hex color sanitization, XML escaping for SVG output, shell-safe snippet escaping, ReDoS-safe parsers, and bounded document/storage validation limits.
- **100% Bilingual & Themeable** — Complete English (`EN`) and Turkish (`TR`) interface across every view and modal, with Light and Dark modes.
- **Vercel Observability Ready** — Pre-wired with `@vercel/analytics` and `@vercel/speed-insights`.

## Keyboard Shortcuts (Studio)

| Shortcut | Action |
| :--- | :--- |
| `⌘K` / `Ctrl+K` | Open Command Palette |
| `/` | Focus endpoint search |
| `⌘Z` / `Ctrl+Z` | Undo last edit |
| `⌘⇧Z` / `Ctrl+Y` | Redo edit |
| `Double-click node` | Edit service, endpoint, or project |
| `F` | Toggle Presentation Mode |
| `+` / `-` / `0` | Zoom canvas in / out / fit view |
| `?` | Show keyboard shortcuts modal |
| `Esc` | Exit presentation / flow trace / clear selection / close modal |

## Local Development

Requirements: Node.js 22.18+ and npm.

```bash
git clone https://github.com/israerendilmen/arboroute.git
cd arboroute
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) for the showcase landing page or [http://localhost:3000/studio](http://localhost:3000/studio) for the full interactive workspace.

## Scripts

```bash
npm run dev        # Start local dev server
npm run typecheck  # Run strict TypeScript check
npm test           # Run unit tests (node --test)
npm run build      # Create production Next.js build
npm run start      # Serve production build
```

## Deploying to Vercel

1. Push this repository to GitHub.
2. Import the repository in [Vercel](https://vercel.com/new).
3. Keep the default Next.js build settings (`npm run build`).
4. Enable **Web Analytics** and **Speed Insights** in your Vercel project dashboard to start collecting metrics automatically.

## Changelog

See [CHANGELOG.md](./CHANGELOG.md) for release history.

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md) for guidelines.

## License

Licensed under the [Apache License, Version 2.0](./LICENSE) — © 2026 ArboRoute Contributors.

See [NOTICE](./NOTICE) for attribution and trademark details. Per Section 6 of Apache-2.0, the **ArboRoute** name, logo, and brand assets under `public/brand/` are not licensed for trademark or commercial rebranding use without prior written permission.
