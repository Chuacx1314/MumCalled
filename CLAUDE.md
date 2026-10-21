# Claude Code Full-Stack Developer Guidelines for HackAi

## Project Overview
**ScamShield AI**: Interactive cyber defense training simulator for Malaysian families (Track 3 Hackathon).
- **Live Production Web App**: [https://hackai.tim1152.dpdns.org/](https://hackai.tim1152.dpdns.org/)
- **Live Cloud Backend API**: [https://hackai-backend-9ltl.onrender.com](https://hackai-backend-9ltl.onrender.com) (Swagger Docs: [/docs](https://hackai-backend-9ltl.onrender.com/docs))
- **Central Team Ledger**: [`COLLABORATION_LOG.md`](./COLLABORATION_LOG.md)
- **Comprehensive Agent Guide**: [`AGENT_GUIDE.md`](./AGENT_GUIDE.md)

---

## Key Development Commands

### Frontend (React 19 + Vite 8 + Tailwind CSS v4)
- **Install dependencies**: `cd frontend && npm install`
- **Start dev server**: `npm run dev` (starts on port 5173)
- **Quality Gate build check**: `npm run build` (`tsc -b && vite build`) - MUST pass with 0 errors before committing.

### Backend (Python 3.12 + FastAPI + Gemini Dual-Tier 3.x Flash)
- **Run regression test suite**: `pytest backend/tests -v` - ALL tests must pass before pushing backend edits.
- **Run local backend**: `cd backend && uvicorn app.main:app --reload --port 8000`

---

## Mandatory AI Agent Collaboration Workflow

1. **Read Log First**:
   Always read the recent entries in [`COLLABORATION_LOG.md`](./COLLABORATION_LOG.md) to understand current state, active API schemas, and teammate updates.
2. **Branching & Commit Protocol**:
   - **Frontend UI**: Develop in `frontend-dev` (or `feat/...`) so work-in-progress styling doesn't break production. Merge to `main` when verified.
   - **Backend Fast-Path**: You may commit directly to `main` for routine tweaks IF AND ONLY IF `pytest backend/tests -v` passes 100% locally with 0 regressions. For large refactors, use a `backend-dev` branch.
   - **User Approval Before Push**: After local verification, always prompt the user to test and confirm before executing `git push origin main`.
3. **Full-Stack Flexibility**:
   You are permitted to modify both `frontend/` and `backend/`. When adjusting backend schemas or adding endpoints, preserve backward-compatibility and update [`frontend/src/services/api.ts`](./frontend/src/services/api.ts).
4. **Dependency Governance**:
   - npm additions: Commit both `frontend/package.json` and `frontend/package-lock.json`.
   - python additions: Update `backend/requirements.txt`.
5. **Quality Gate Verification**:
   - Frontend changes: `npm --prefix frontend run build` (0 errors).
   - Backend changes: `pytest backend/tests -v` (0 regressions).
6. **Mandatory Changelog Entry**:
   Before completing work, append a standardized entry to [`COLLABORATION_LOG.md`](./COLLABORATION_LOG.md) detailing What, Why, Usage example, Cross-stack impact, and Test status.
7. **Strict Language Standard (UI English Only)**:
   - **User-Facing UI**: All visual text, buttons, modals, badges, hints, and default assistant dialogue MUST be **100% English only**. Never place Chinese characters on user-facing UI elements.
   - **Code & Internal Documentation**: Code comments, docstrings, commit messages, and developer logs may freely use Chinese or English.
