---
title: CLAUDE
type: note
permalink: dev-tool-web/claude
---

# Dev Tool Web (Frontend)

Trước khi làm bất kỳ việc gì trong thư mục này, đọc các file sau (đường dẫn tính từ gốc repo).

## Luôn đọc

1. `docs/standards/rules/fe-code-structure-rules.md`: toàn bộ quy tắc FE (cấu trúc feature, chia component, shared `app-*`, state, style, test, lint, checklist review).
2. `web/dev-tool-web/src/theme/tokens.css` và `dark.css`: design token `--app-*` được phép dùng.
3. `web/dev-tool-web/src/app/shared/ui/`: shared component `app-*` đã có. Xem input và story của component trước khi định tạo mới.

## Đọc theo việc

| Việc | File |
|---|---|
| Làm màn tradebot | `docs/superpowers/specs/tradebot/dev-tool-web/README.md` và `mockups/` cùng thư mục |
| Thực hiện plan tradebot | `docs/superpowers/plans/2026-12-09-tradebot-web-foundation.md`, `2026-12-09-tradebot-web-p4.md`, `2026-12-09-tradebot-web-p5.md`; thiết kế: `docs/superpowers/specs/2026-12-09-tradebot-web-ui-redesign-design.md` |
| Gọi API backend | Spec của service trong `docs/superpowers/specs/tradebot/` (`trade-bot-mcrs/`, `ai-agent-mcrs.md`, `job-service.md`); FE chỉ gọi `ai-agent-mcrs`, không gọi `ai-agent-excute-service` |
| Viết Playwright E2E | `web/dev-tool-web/.env.example` (tên biến tài khoản test) và `web/dev-tool-web/e2e/` |
| Lệnh chạy (dev, test, lint, build, e2e) | `web/dev-tool-web/README.md` |

## Skill phải chạy trước khi làm giao diện

UI/UX Pro Max và Taste (`taste-skill`).

## E2E thật

Test API và giao diện thật (không mock) đặt ở `e2e-real/`, chạy bằng `playwright.real.config.ts`, theo `.agents/skills/feature-flow/references/e2e.md` của repo cha. `e2e/` hiện chạy mock.
