# 🤖 Team & AI Agent Full-Stack Development Guide (全栈开发与协同指南)

> **Target Audience**: All Team Developers and AI Coding Agents (Cursor, Claude Code, Antigravity, Copilot, etc.)  
> **Project**: ScamShield AI (Cyber Defense Training Simulator - Track 3)  
> **Repository**: [https://github.com/chenxi1227/HackAi](https://github.com/chenxi1227/HackAi)  
> **Live Production Web App**: [https://hackai.tim1152.dpdns.org/](https://hackai.tim1152.dpdns.org/)  
> **Live Backend API**: [https://hackai-backend-9ltl.onrender.com](https://hackai-backend-9ltl.onrender.com) (Swagger Docs: [/docs](https://hackai-backend-9ltl.onrender.com/docs))  
> **Central Change Ledger**: [`COLLABORATION_LOG.md`](./COLLABORATION_LOG.md)

---

## 🌟 1. Full-Stack Team Architecture & Collaboration

Both team developers and their respective AI agents can inspect, develop, and modify both frontend and backend codebases.

```mermaid
flowchart LR
    subgraph FrontendStack["Frontend (React 19 + Vite 8 + Tailwind v4)"]
        UI["WhatsApp Simulator UI"]
        CallStage["Voice Call & Web Speech TTS"]
        Sandbox["Threat Sandbox Inspector"]
        APICall["src/services/api.ts"]
    end

    subgraph BackendStack["Backend (FastAPI + Dual-Tier Gemini 3.x Flash)"]
        Router["FastAPI Endpoints"]
        Sec["3-Tier Security & Token Guard"]
        Victim["Victim Agent (Mum) - 3.5 Flash Lite"]
        NSRC["NSRC Agent (Insp. Rozlan)"]
        Author["Authoring Agent - 3.5 Flash"]
        Grader["Grader & Rubric Agent"]
    end

    APICall -->|X-App-Security-Token| Sec
    Sec --> Router
    Router --> Victim
    Router --> NSRC
    Router --> Author
    Router --> Grader
```

---

## 🛡️ 2. The Four Golden Rules

### Rule 1: Branch Isolation & Fast-Path Protocol (分支与提交流程)
- Production branch `main` is tied directly to the live Cloudflare Pages and Render auto-deployments.
- **Frontend Work**:
  - Because UI changes are visually iterative, developers/agents should use `frontend-dev` (or `feat/...`).
  - Cloudflare automatically creates preview deployments for non-main branches.
  - Once verified, merge into `main` to push live.
- **Backend Work (Fast-Path vs Refactor)**:
  - **Daily tweaks & features (Fast-Path)**: You can commit directly to `main` IF AND ONLY IF `pytest backend/tests -v` passes 100% locally. Never push untested backend code to `main`.
  - **Large architectural refactors**: Create a `backend-dev` branch first, verify end-to-end, and merge into `main` after complete testing.
  - **User Approval Before Remote Push**: Even on the fast-path, always notify the user to test locally first and wait for explicit confirmation before executing `git push origin main`.

### Rule 2: Dependency & Lockfile Governance
- **Adding npm packages**: If an agent installs a new npm dependency, it **MUST commit both `package.json` AND `package-lock.json`**. Verify compatibility with React 19.
- **Adding Python packages**: If an agent installs a Python dependency, it **MUST update `backend/requirements.txt`**.
- Any new dependency must be documented in `COLLABORATION_LOG.md`.

### Rule 3: API Contract & Backward Compatibility
- **Backward-Compatible First**: Always prefer adding new optional fields to API schemas rather than deleting or renaming existing fields.
- **Single Source of Truth**: All frontend API client functions and TypeScript interfaces live in:
  📁 [`frontend/src/services/api.ts`](./frontend/src/services/api.ts)
- If you make a breaking change or add a new endpoint:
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

### Rule 5: Strict Language Standard (UI 100% English Only)
- **User-Facing UI Elements**:
  - All visual UI components, buttons, navigation pills, modals, alert banners, tooltips, and default dialogue options **MUST be strictly 100% English**.
  - **Zero Chinese characters** on user-facing UI screens.
- **Code, Comments & Internal Logs**:
  - Internal code comments, Python docstrings, git commit messages, and `COLLABORATION_LOG.md` descriptions may be written in Chinese or English based on developer preference.

---

## ⚡ 3. Quick Local Setup

### Frontend Development (Connects to Live Cloud Backend)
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

### Backend Development (Local Python & Pytest)
1. In `backend/.env`:
   Configure `GEMINI_API_KEY`, `GEMINI_MODEL=gemini-3.5-flash-lite`, and `GEMINI_AUTHORING_MODEL=gemini-3.5-flash`.
2. Run test suite:
   ```bash
   pytest backend/tests -v
   ```
3. Run local server:
   ```bash
   cd backend && uvicorn app.main:app --reload --port 8000
   ```

---

## 🧩 4. Directory & Component Architecture

### Frontend (`frontend/src/`)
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

### Backend (`backend/app/`)
| Module / Subfolder | Role in AI Backend Engine |
| :--- | :--- |
| **`app/main.py`** | FastAPI app entrypoint, CORS middleware, `/health` and `/api/llm/test` probes. |
| **`app/config.py`** | Hot-reloading settings (`.env`), model selection, rate limit and security tokens. |
| **`app/services/security.py`** | 3-tier security: `X-App-Security-Token` guard & in-memory sliding-window IP rate limiter. |
| **`app/agents/victim_agent.py`** | Mum persona dialogue agent (emotional states, panic index, clue disclosure). |
| **`app/agents/authoring_agent.py`** | Scenario authoring engine (4-pillar framework, Spymax/Trojan synthesis). |
| **`app/agents/nsrc_agent.py`** | Inspector Rozlan 997 police agent (incident evidence, PayNet stop-payment freeze order). |
| **`app/agents/grader_agent.py`** | Evaluation rubric grader (S/A/B/C/F tier ranking against Malaysian benchmarks). |
| **`app/services/live_threat_crawler.py`** | Autonomous crawler fetching live Malaysian scam news (Google News MY, Bernama, PDRM CCID). |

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
