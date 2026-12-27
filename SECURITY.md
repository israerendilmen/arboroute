# Security Policy

## Supported Versions

ArboRoute is actively developed on the `main` branch. Security fixes are released directly to the latest version deployed at [https://arboroute.vercel.app](https://arboroute.vercel.app).

## Security Architecture

ArboRoute is a **local-first, zero-backend** application:

- All API trees, OpenAPI/YAML/Postman/GraphQL/cURL imports, and custom workspaces stay in your browser (`localStorage`). No API specs or credentials are transmitted to any ArboRoute server.
- Shareable URLs (`#tree=...`) store compressed snapshots in the URL fragment only, which browsers do not send in HTTP requests.
- Imported documents are validated and sanitized client-side (`src/lib/security.ts` and `validateApiTreeDocument`):
  - Enforces document size and entity-count caps to guard against memory exhaustion.
  - Rejects unsafe URL protocols (`javascript:`, `data:`, `vbscript:`, `file:`) on external links and base URLs.
  - Strictly validates hex colors and XML-escapes all generated SVG content to prevent XSS/SVG injection.
  - Guards JSON parsing and map keys against prototype pollution (`__proto__`, `constructor`, `prototype`).
- Production responses include hardened HTTP headers (`Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, and `Strict-Transport-Security`).

## Reporting a Vulnerability

If you discover a security vulnerability, please **do not** open a public GitHub issue containing exploit details. Instead, send a private report to:

- **Email:** `programerisra@gmail.com`

Please include:

1. A concise description of the vulnerability and its impact.
2. Steps to reproduce or a minimal proof-of-concept payload (redacted of any sensitive data).
3. Your suggested fix, if available.

We aim to acknowledge reports within **72 hours** and publish fixes promptly.
