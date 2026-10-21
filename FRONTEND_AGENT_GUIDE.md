# 🤖 Team & AI Agent Development Protocol (团队与 AI 协同开发指南)

> **Target Audience**: Team Members and AI Coding Agents (Cursor, Claude Code, Antigravity, Copilot, etc.)  
> **Project**: ScamShield AI (Cyber Defense Training Simulator - Track 3)  
> **Repository**: [https://github.com/chenxi1227/HackAi](https://github.com/chenxi1227/HackAi)  
> **Live Production**: [https://hackai.chuachenxi7.workers.dev/](https://hackai.chuachenxi7.workers.dev/)  
> **Live Backend API**: [https://hackai-backend-9ltl.onrender.com](https://hackai-backend-9ltl.onrender.com) (Swagger Docs: [/docs](https://hackai-backend-9ltl.onrender.com/docs))  
> **Central Change Ledger**: [`COLLABORATION_LOG.md`](./COLLABORATION_LOG.md)

---

## 🌟 1. Core Collaboration Principles & Scope

- **Primary Teammate Domain**: `/frontend` (React 19, Tailwind CSS v4, Lucide icons, audio controls, WhatsApp simulator layout).
- **Primary Backend Domain**: `/backend` (FastAPI, Google Gemini Dual-Tier 3.x Flash agents, scoring rubrics, NSRC 997 integration).
- **Two-Way Flexibility**:
  - The frontend teammate (and their agent) **IS PERMITTED** to modify backend code if needed for a feature!
  - However, all modifications across stacks must follow the **Four Golden Rules** below to protect production stability.

---

## 🛡️ 2. The Four Golden Rules

### Rule 1: Feature Branch Isolation (`frontend-dev` ➔ `main`)
- Production branch `main` is tied directly to the live Cloudflare Pages and Render auto-deployments.
- **Always develop in `frontend-dev` (or `feat/*`)**:
  ```bash
  git checkout -b frontend-dev
  ```
- Cloudflare automatically creates a preview URL for `frontend-dev`.
- Once verified and clean, merge `frontend-dev` into `main` to trigger the production deployment.

### Rule 2: Dependency & Lockfile Governance
- **Adding npm packages**: If an agent installs a new npm dependency, it **MUST commit both `package.json` AND `package-lock.json`**. Verify it is compatible with React 19.
- **Adding Python packages**: If an agent installs a Python dependency, it **MUST update `backend/requirements.txt`**.
- Any new dependency must be documented in `COLLABORATION_LOG.md`.

### Rule 3: API Contract & Backward Compatibility
- **Backward-Compatible First**: Always prefer adding new optional fields to API schemas rather than deleting or renaming existing fields.
- **Single Source of Truth**: All frontend API client functions and TypeScript interfaces live in:
  📁 [`frontend/src/services/api.ts`](./frontend/src/services/api.ts)
- If you make a breaking change or add a new endpoint, you **MUST**:
  1. Update `backend/app/schemas/`.
  2. Update `frontend/src/services/api.ts`.
  3. Mark `[BREAKING CHANGE]` in `COLLABORATION_LOG.md`.
  4. Test against the interactive Swagger docs: `https://hackai-backend-9ltl.onrender.com/docs`.

### Rule 4: Environment Variable Hygiene & Central Logging
- **Never commit `.env`** (it is protected by `.gitignore`).
- If you add any new environment variable:
  1. Add it to `frontend/.env.example` or `backend/.env.example` with dummy values.
  2. Document its purpose and default in `COLLABORATION_LOG.md`.
  3. Update Cloudflare Pages / Render environment variables in their dashboards.

---

## ⚡ 3. Local Setup for Frontend Development (Zero Python Needed)

You do **NOT** need to install Python or configure Gemini keys locally:
1. In `frontend/.env`:
   ```env
   VITE_API_BASE=https://hackai-backend-9ltl.onrender.com
   VITE_APP_ACCESS_TOKEN=sk_live_NJEm4wrJtVJe9FFotC93SV8JjGRbJ9A4ipQaGQrFEj0
   ```
2. Install & run:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
3. Quality Gate check before committing:
   ```bash
   npm --prefix frontend run build
   ```
   (Must complete with **0 TypeScript / CSS build errors**).

---

## 🧩 4. Frontend Component Architecture

| Component File | Role / Feature in Simulator |
| :--- | :--- |
| **`src/App.tsx`** | Main shell, WhatsApp web layout, global modal state management. |
| **`src/components/web/ChatArea.tsx`** | WhatsApp chat bubble window, scam forward messages, quick inspect button. |
| **`src/components/web/WhatsAppCallModal.tsx`** | Real-time phone dialogue with Mum, audio waveform, transcript, panic index meter, tactical directives. |
| **`src/components/web/InvestigateModal.tsx`** | Threat Sandbox Inspector: Tab 1 Surface Facts, Tab 2 User Forensic Triage, Tab 3 NSRC Remedies. |
| **`src/components/web/NSRCHotlineCallModal.tsx`** | NSRC 997 hotline call stage with Insp. Rozlan, PayNet freeze order dispatch. |
| **`src/components/web/DebriefModal.tsx`** | Tactical after-action review scorecard, rubric benchmarks, defense certificate. |
| **`src/components/web/BankKillSwitchModal.tsx`** | Malaysian Bank Kill Switch simulation (Maybank/CIMB/Public Bank). |
| **`src/components/web/PhoneDialerModal.tsx`** | Keypad dialer with 997 autofill. |
| **`src/components/web/MissionHubModal.tsx`** | Pre-incident vs post-incident scenario selector & live scam news crawler. |
| **`src/components/web/SettingsModal.tsx`** | Voice selection (Bella/Matilda/Jessica), Speech synthesis mode, engine latency test. |

---

## 📝 5. Mandatory Agent Protocol: Updating `COLLABORATION_LOG.md`

Whenever an agent finishes a task, it must append an entry to [`COLLABORATION_LOG.md`](./COLLABORATION_LOG.md) before pushing:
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
