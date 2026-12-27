<p align="center">
  <img src="./public/brand/apitree-banner.png" alt="ApiTree — Interactive API Branch & Dependency Visualizer" width="100%" />
</p>

# ApiTree

Open-source interactive visualizer for **API branches**, **endpoint purposes & dependencies**, **architecture health audits**, and **connected project impact**.

Map your company's or your own services in one place: see which endpoint calls or triggers another, what each route does, spot deprecated endpoints still in active use, and know exactly which web, mobile, worker, or partner projects break before shipping a change.

- **Live Demo:** https://apitree.vercel.app
- **Studio:** https://apitree.vercel.app/studio
- **Repository:** https://github.com/israerendilmen/apitree
- **License:** Apache-2.0 (see [LICENSE](./LICENSE) & [NOTICE](./NOTICE))
- **Stack:** Next.js (App Router), React, TypeScript, Tailwind CSS v4, Vercel Analytics & Speed Insights

## Features

- **3-Zone Interactive Topology Canvas (`/studio`)** — Visualize API Services, nested Endpoint Branches, inter-endpoint dependencies (`calls`, `triggers`, `authenticates`, `reads-from`, `publishes`), and Connected Projects with pan, zoom, fit-to-view, interactive relation-filter legend, and click-to-highlight blast radius.
- **Branch List & Project Matrix Views** — Inspect routes as a collapsible hierarchy grouped by service or toggle project-to-endpoint connections directly in a matrix that flags deprecated endpoints still consumed by active apps.
- **Architecture Health Audit & Breaking-Change Simulator** — Real-time `0–100` score & letter grade (`A–F`) with automated checks for deprecated routes in use, circular dependencies, unauthenticated mutations, high synchronous latency chains, orphan endpoints, and missing rate limits. Generate and copy ready-to-paste **Migration Checklist (Markdown)** reports for any route.
- **Power-User Studio Workflow** — `⌘K` / `Ctrl+K` Command Palette, full **Undo / Redo** history (`⌘Z` / `⌘⇧Z`), multi-workspace local persistence with inline renaming, and zero-backend **Shareable URLs** (`#tree=...` deflate-compressed snapshots).
- **Rich Inspector & Payload Authoring** — View and edit method, status, auth, rate limit, latency, notes, clickable upstream/downstream dependencies, execution/latency call trace, connected projects checklist, and copyable request/response JSON examples.
- **Multi-Format Import & Export**
  - **Import:** OpenAPI 3.0/3.1 JSON, Swagger 2.0 JSON, **Postman Collection v2.1 JSON**, **cURL command(s)**, or native ApiTree JSON.
  - **Export:** ApiTree JSON, **OpenAPI 3.1 JSON**, **Mermaid `flowchart LR`**, and full **Markdown Architecture Catalog (`API_ARCHITECTURE.md`)**.
- **Bilingual & Themeable** — Complete English (`EN`) and Turkish (`TR`) interface with Light and Dark modes.
- **Vercel Observability Ready** — Pre-wired with `@vercel/analytics` and `@vercel/speed-insights`.

## Keyboard Shortcuts (Studio)

| Shortcut | Action |
| :--- | :--- |
| `⌘K` / `Ctrl+K` | Open Command Palette |
| `/` | Focus endpoint search |
| `⌘Z` / `Ctrl+Z` | Undo last edit |
| `⌘⇧Z` / `Ctrl+Y` | Redo edit |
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
