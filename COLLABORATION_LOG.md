# 📋 Team & AI Agent Shared Collaboration Log (前后端协同日志)

> **Purpose**: This file is the single source of truth for all asynchronous updates made by team members and their AI coding agents (Cursor, Claude Code, Antigravity, Copilot, etc.).  
> **Rule for Agents & Developers**:  
> 1. Always **read this log first** before starting any new feature or refactor.  
> 2. Whenever you modify API schemas, backend logic, component props, or add dependencies, you **must append an entry** using the template below before committing.

---

## 📝 Change Log Template (每次改动复制此模板追加到末尾)

```markdown
### [YYYY-MM-DD HH:MM] [Author / Agent] [Scope: Frontend / Backend / Fullstack]
- **1. What was changed (改动内容)**:
  - Exact files modified and new files added.
- **2. Purpose & Why (改动用处)**:
  - What problem does this solve? What feature does it enable?
- **3. How to Use / Usage (用法与调用示例)**:
  - Code snippet, request/response payload example, or component prop usage.
- **4. Impact on the other side (对另一端的影响)**:
  - Frontend impact if backend changed (e.g. new field in `api.ts`).
  - Backend impact if frontend changed (e.g. expecting a new header or param).
- **5. Verification & Tests (测试状态)**:
  - Exact command run (e.g., `npm run build`, `pytest backend/tests -v`) and outcome.
```

---

## 🏛️ System Baseline & Historical Log (系统基准与历史记录)

### [2026-10-21 04:00] [Backend Agent] [Scope: Fullstack Baseline & Cloud Launch]
- **1. What was changed (改动内容)**:
  - Configured and deployed full-stack cloud architecture:
    - Frontend deployed on Cloudflare Pages/Workers: `https://hackai.chuachenxi7.workers.dev/`
    - Backend deployed on Render: `https://hackai-backend-9ltl.onrender.com`
    - UptimeRobot monitor active: Pinging `/health` every 5 minutes for zero cold start.
  - Implemented Dual-Tier 3.x Flash AI Architecture (`gemini-3.5-flash-lite` for live phone calls, `gemini-3.5-flash` for threat authoring).
  - Implemented Mode A 3-Tier Security Guard (`X-App-Security-Token`, 15 req/min in-memory IP rate limiter, CORS origin controls).
  - Configured native Cloudflare SPA routing support.
- **2. Purpose & Why (改动用处)**:
  - Enable teammate to develop UI with zero Python or Gemini API setup.
  - Protect user's personal Google Gemini API quota against automated scrapers while providing judges with an instant, click-and-play experience.
- **3. How to Use / Usage (用法与调用示例)**:
  - In `frontend/.env`:
    ```env
    VITE_API_BASE=https://hackai-backend-9ltl.onrender.com
    VITE_APP_ACCESS_TOKEN=sk_live_NJEm4wrJtVJe9FFotC93SV8JjGRbJ9A4ipQaGQrFEj0
    ```
  - All API calls in `frontend/src/services/api.ts` automatically attach `X-App-Security-Token`.
  - Backend Swagger UI is publicly browsable at: `https://hackai-backend-9ltl.onrender.com/docs`
- **4. Impact on the other side (对另一端的影响)**:
  - Frontend code is fully functional out of the box.
  - Unauthenticated curl requests to AI endpoints (`/api/chat/turn`, `/api/nsrc/turn`, `/api/grade`, `/api/scenarios/generate`) return `403 Forbidden`.
  - Requests exceeding 15 per minute return `429 Too Many Requests`.
- **5. Verification & Tests (测试状态)**:
  - `pytest backend/tests -v`: 41/41 tests PASSED.
  - `npm --prefix frontend run build`: PASSED in 1.78s with 0 errors.
  - Live production verified on `https://hackai.chuachenxi7.workers.dev/`.
