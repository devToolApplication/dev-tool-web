---
title: README
type: note
permalink: dev-tool-web/readme
---

# Dev Tool Web

Frontend Angular 21 của dự án (trading tools, AI agent UI, developer utilities).

## Đọc trước khi code

- Rule chi tiết: `docs/standards/rules/fe-code-structure-rules.md` (ở gốc repo) — cấu trúc feature, chia component nhỏ, mở rộng shared `app-*`, state, bảng/form/bộ lọc, test, lint, checklist review.
- Quy ước ngắn và lệnh: `CLAUDE.md` trong thư mục này.

## Cấu trúc chính

```text
src/app
|-- core        # auth, interceptor, service toàn app
|-- features    # mỗi nghiệp vụ một thư mục: <x>.module.ts, <x>.routes.ts, api, models, stores, components, pages
`-- shared      # SharedModule và shared UI app-* (chỉ hiển thị, không biết nghiệp vụ)
```

## Lệnh

```powershell
npm run start:dev   # dev server, môi trường Local, cổng 4200
npm run test        # unit test (vitest)
npm run lint
npm run typecheck
npm run build
npm run e2e         # Playwright
```
