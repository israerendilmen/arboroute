# ApiTree

Open-source interactive visualizer for **API branches**, **endpoint purposes & dependencies**, and **connected project impact**.

Map your company's or your own services in one place: see which endpoint calls or triggers another, what each route does, and exactly which web, mobile, worker, or partner projects break when an endpoint changes.

- **Repository:** https://github.com/israerendilmen/apitree
- **License:** MIT
- **Stack:** Next.js (App Router), React, TypeScript, Tailwind CSS v4, Vercel Analytics & Speed Insights

## Features

- **3-Zone Interactive Topology Canvas (`/studio`)** — Visualize API Services, nested Endpoint Branches, inter-endpoint dependencies (`calls`, `triggers`, `authenticates`, `reads-from`, `publishes`), and Connected Projects with pan, zoom, fit-to-view, and click-to-highlight blast radius.
- **Branch List & Project Matrix Views** — Inspect routes as a collapsible tree grouped by service or toggle project-to-endpoint connections directly in a matrix that highlights deprecated endpoints still in use.
- **Full Endpoint Inspector** — View method, status, auth type, rate limit, latency, notes, clickable upstream/downstream dependencies, connected projects checklist, and copyable request/response JSON examples.
- **OpenAPI 3.x / Swagger Import & Exports** — Import OpenAPI 3.0/3.1 or Swagger 2.0 JSON (or native ApiTree JSON) directly in the browser. Export as portable JSON or Mermaid `flowchart LR` diagrams for READMEs and docs.
- **Local-First & Zero Backend** — Everything runs client-side with automatic `localStorage` persistence. Includes 3 built-in architecture presets (**Acme Commerce Cloud**, **PulsePay Payments API**, **NovaAI Platform**).
- **Bilingual & Themeable** — Full English (`EN`) and Turkish (`TR`) interface with Light and Dark modes.
- **Vercel Observability Ready** — Pre-wired with `@vercel/analytics` and `@vercel/speed-insights`.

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

MIT © 2026 ApiTree Contributors
