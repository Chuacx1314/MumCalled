# 🤖 Frontend AI Agent Development & UI Collaboration Guide

> **Target Audience**: Teammate and Teammate's AI Coding Agent (Cursor, Claude Code, Antigravity, Copilot, etc.)  
> **Project**: ScamShield AI (Cyber Defense Training Simulator - Track 3)  
> **Repository**: [https://github.com/chenxi1227/HackAi](https://github.com/chenxi1227/HackAi)  
> **Live Production**: [https://hackai.chuachenxi7.workers.dev/](https://hackai.chuachenxi7.workers.dev/)

---

## 🎯 1. Division of Labor & Scope Boundaries

- **Your Responsibility**: Everything inside `/frontend` (React 19 components, Tailwind CSS v4 styling, UX interactions, responsive layouts, audio UI).
- **Backend Responsibility**: Managed by the backend teammate under `/backend` (FastAPI, Google Gemini Dual-Tier 3.x Flash agents, prompts, scoring rubrics).
- **CRITICAL AGENT RULE**: **Do NOT modify or delete files in `/backend`**. All backend APIs are already deployed and running live on the cloud.

---

## ☁️ 2. Live Cloud Backend & API Contract

You **do NOT need to install Python, virtual environments, or configure Gemini API keys**. The backend is already deployed, authenticated, and kept alive 24/7 on the cloud:

- **Live Backend API**: `https://hackai-backend-9ltl.onrender.com`
- **Interactive Swagger API Docs**: [https://hackai-backend-9ltl.onrender.com/docs](https://hackai-backend-9ltl.onrender.com/docs)
- **API Client Source of Truth**: All frontend API functions and TypeScript interfaces are defined in:
  📁 [`frontend/src/services/api.ts`](./frontend/src/services/api.ts)

### Local Environment Setup (1 Step)
Create `frontend/.env` with the following contents:
```env
VITE_API_BASE=https://hackai-backend-9ltl.onrender.com
VITE_APP_ACCESS_TOKEN=sk_live_NJEm4wrJtVJe9FFotC93SV8JjGRbJ9A4ipQaGQrFEj0
```
Run the local dev server:
```bash
cd frontend
npm install
npm run dev
```
`api.ts` automatically attaches `X-App-Security-Token` to all outgoing requests. Your local frontend will communicate seamlessly with the cloud AI!

---

## 🧩 3. Key Frontend Components Map

All UI code is located under `frontend/src/`:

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

## 🛠️ 4. Tech Stack & Agent Coding Conventions

- **Framework**: React 19 (`react`, `react-dom`)
- **Build Tool**: Vite 8
- **Styling**: Tailwind CSS v4 (native `@theme` and utility classes)
- **Icons**: Lucide React (`lucide-react`)
- **TypeScript**: Strict mode enabled

### Quality Gate (Mandatory Before Push)
Before committing any changes, the agent must run:
```bash
npm --prefix frontend run build
```
Ensure `tsc -b && vite build` completes with **0 errors**.

---

## 🚀 5. Git & Automated Cloud Deployment

1. The repository uses GitHub `main` branch as the single source of truth.
2. **Pull before starting work**:
   ```bash
   git pull origin main
   ```
3. **Pushing UI changes**:
   ```bash
   git add frontend/
   git commit -m "feat(ui): your descriptive commit message"
   git push origin main
   ```
4. **Instant Auto-Deploy**:
   Cloudflare Pages is connected to `main`. Every time you push, Cloudflare **automatically rebuilds and redeploys the frontend within 45 seconds** to:
   🔗 [https://hackai.chuachenxi7.workers.dev/](https://hackai.chuachenxi7.workers.dev/)
