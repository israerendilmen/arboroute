# Contributing to ArboRoute

Thanks for your interest in contributing to **ArboRoute**! Contributions of bug fixes, UI improvements, new OpenAPI parser capabilities, preset architectures, and documentation are welcome.

## Local Setup

```bash
git clone https://github.com/israerendilmen/arboroute.git
cd arboroute
npm install
npm run dev
```

## Checks Before Opening a Pull Request

```bash
npm run typecheck
npm test
npm run build
```

## Guidelines

- Keep TypeScript strictly typed (no unnecessary `any`).
- Update both English (`en`) and Turkish (`tr`) strings in `src/lib/i18n.ts` when adding visible UI text.
- Add or update unit tests in `tests/apitree.test.ts` for graph layout, impact analysis, OpenAPI import, or validation changes.
- Do not commit secrets, `.env` files, or private company API schemas.
