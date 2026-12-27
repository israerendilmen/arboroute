<p align="center">
  <img src="./public/brand/apitree-banner.png" alt="ApiTree — Interactive API Branch & Dependency Visualizer" width="100%" />
</p>

# ApiTree

Open-source interactive visualizer for **API branches**, **endpoint purposes & dependencies**, **architecture health audits**, **topology diffs**, and **connected project impact**.

Map your company's or your own services in one place: see which endpoint calls or triggers another, what each route does, spot deprecated endpoints still in active use, diff breaking changes before release, and know exactly which web, mobile, worker, or partner projects are affected.

- **Live Demo:** https://apitree.vercel.app
- **Studio:** https://apitree.vercel.app/studio
- **Repository:** https://github.com/israerendilmen/apitree
- **License:** Apache-2.0 (see [LICENSE](./LICENSE) & [NOTICE](./NOTICE))
- **Security:** See [SECURITY.md](./SECURITY.md)
- **Stack:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Vercel Analytics & Speed Insights

## Features

- **3-Zone Interactive Topology Canvas (`/studio`)** — Visualize API Services, nested Endpoint Branches, inter-endpoint dependencies (`calls`, `triggers`, `authenticates`, `reads-from`, `publishes`), and Connected Projects with pan, zoom, fit-to-view, **interactive Mini-Map**, relation-filter legend, double-click quick edit, quick **SVG download**, and click-to-highlight blast radius.
- **Branch List & Project Matrix Views** — Inspect routes as a collapsible hierarchy grouped by service or toggle project-to-endpoint connections directly in a matrix that flags deprecated endpoints still consumed by active apps.
- **Architecture Health Audit & Breaking-Change Simulator** — Real-time `0–100` score & letter grade (`A–F`) with automated checks for deprecated routes in use, circular dependencies, unauthenticated mutations, high synchronous latency chains, orphan endpoints, and missing rate limits. Generate and copy ready-to-paste **Migration Checklist (Markdown)** reports for any route.
- **API Topology Diff & PR Changelog** — Compare any baseline preset, saved workspace, or pasted spec (OpenAPI JSON/YAML, Postman, GraphQL, cURL, ApiTree JSON) against your active workspace to detect breaking removals, auth tightening, deprecations, and impacted projects. Copy a PR-ready Markdown diff report in one click.
- **Power-User Studio Workflow** — `⌘K` / `Ctrl+K` Command Palette, full **Undo / Redo** history (`⌘Z` / `⌘⇧Z`), multi-workspace local persistence with **inline rename / duplicate / delete**, non-blocking confirm dialogs, undo toasts, and zero-backend **Shareable URLs** (`#tree=...` deflate-compressed snapshots).
- **Rich Inspector & Payload Authoring** — View and edit method, status, auth, rate limit, latency, notes, clickable upstream/downstream dependencies, execution/latency call trace, connected projects checklist, and copyable request/response JSON examples.
- **Multi-Format Import & Export**
  - **Import:** OpenAPI 3.0/3.1 (**JSON & YAML** with webhook & example extraction), Swagger 2.0, **Postman Collection v2.1 JSON**, **GraphQL SDL** (`Query`/`Mutation`/`Subscription`), **cURL command(s)**, or native ApiTree JSON.
  - **Export:** ApiTree JSON, **OpenAPI 3.1 JSON**, standalone **SVG Vector** (Dark/Light, XML-escaped), **Mermaid `flowchart LR`**, and full **Markdown Architecture Catalog (`API_ARCHITECTURE.md`)**.
- **Security Hardened & Local-First** — Zero backend storage, strict HTTP security headers (`Content-Security-Policy`, `HSTS`, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`), URL protocol & hex color sanitization, XML escaping for SVG output, and bounded document validation limits.
- **Bilingual & Themeable** — Complete English (`EN`) and Turkish (`TR`) interface with Light and Dark modes.
- **Vercel Observability Ready** — Pre-wired with `@vercel/analytics` and `@vercel/speed-insights`.

## Keyboard Shortcuts (Studio)

| Shortcut | Action |
| :--- | :--- |
| `⌘K` / `Ctrl+K` | Open Command Palette |
| `/` | Focus endpoint search |
| `⌘Z` / `Ctrl+Z` | Undo last edit |
| `⌘⇧Z` / `Ctrl+Y` | Redo edit |
| `Double-click node` | Edit service, endpoint, or project |
| `Esc` | Close menus / dialogs |

## Local Development

Requirements: Node.js 22.18+ and npm.

```bash
git clone https://github.com/israerendilmen/apitree.git
cd apitree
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

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md) for guidelines.

## License

Licensed under the [Apache License, Version 2.0](./LICENSE) — © 2026 ApiTree Contributors.

See [NOTICE](./NOTICE) for attribution and trademark details. Per Section 6 of Apache-2.0, the **ApiTree** name, logo, and brand assets under `public/brand/` are not licensed for trademark or commercial rebranding use without prior written permission.
