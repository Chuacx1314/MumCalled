# Claude Code Agent Guidelines for HackAi

## Project Overview
This repository contains the ScamShield AI simulator.
- Central Ledger: `COLLABORATION_LOG.md`
- Complete Protocol: `FRONTEND_AGENT_GUIDE.md`
- Live Production: `https://hackai.chuachenxi7.workers.dev/`
- Live Backend: `https://hackai-backend-9ltl.onrender.com`

## Mandatory Workflow for AI Agents
1. **Read Log First**: Review recent changes in `../COLLABORATION_LOG.md`.
2. **Branch Isolation**: Develop in `frontend-dev` (or feature branch), not directly on `main`.
3. **Cross-Stack Capability**: You may edit `frontend/` and `backend/` as needed, but preserve API contract compatibility in `src/services/api.ts`.
4. **Dependencies**: If adding npm packages, commit `package-lock.json`. If adding python packages, update `../backend/requirements.txt`.
5. **Quality Gate**: Run `npm run build` (`tsc -b && vite build`) and ensure 0 errors. If backend modified, run `pytest ../backend/tests -v`.
6. **Append Changelog**: Always append a standardized entry to `../COLLABORATION_LOG.md` explaining What, Why, Usage, Cross-Stack Impact, and Verification results.
