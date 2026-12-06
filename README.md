# Mum Called: Scam Response Simulator 🛡️🇲🇾

> **Track 3: Scam Defence & Awareness Project**  
> An interactive multi-agent cyber crisis defense training simulator designed for Malaysian families. Players guide Mum through high-stress Malaysian scam scenarios (Pos Laju FPX phishing, fake PDRM warrants, Macau scams, APK traps, and secondary recovery scams), investigate digital evidence in a training sandbox, activate bank kill-switches, and coordinate with the National Scam Response Centre (NSRC 997).

---

## 🌐 Live Deployment

- **Frontend (Cloudflare Workers + Custom Domain)**: https://mum.tim1152.site/ (Fallback `workers.dev`: https://mumcalled.chuachenxi7.workers.dev)
- **Backend API (Render)**: https://hackai-backend-9ltl.onrender.com (Swagger Docs: [`/docs`](https://hackai-backend-9ltl.onrender.com/docs))

> Note: The backend runs on Render's free tier and may take ~30–50 seconds to wake up on the first request after 15 minutes of inactivity.

---

## ✨ Key Features

- **Real-Time Multi-Agent Crisis Simulation**:
  - **Mum Agent**: Expressive Malaysian family victim persona with emotional state transitions, hidden fact revelation, live pressure events (SMS, emails, unknown calls), and autonomous escalation if left unguided.
  - **Voice & Text Call Interface**: WhatsApp-styled call modal with live audio waveform visualization, barge-in support, browser Web Speech API (or optional ElevenLabs TTS), and DLP privacy masking preview.
- **Training Evidence Sandbox (`Training Browser`)**:
  - **Semak Mule** mule account & phone number lookup
  - **Domain WHOIS** age/registrar/spoofing inspection
  - **File Forensics Scanner** for suspicious `.zip` / `.apk` payloads
  - **Safe Search** with secondary recovery-scam trap detection
- **Emergency Response Hotlines**:
  - **NSRC 997 Officer** & **Bank Fraud Hotline** interactive dialer and IVR/agent workflows to trace transfers and trigger bank kill-switches.
- **Tactical Debrief & Watch the Expert**:
  - Milestone scoring against official Malaysian anti-scam golden-path response steps, harmful-advice detection, interactive Q&A coach, Past Calls tracking, and in-place **Watch the Expert** walkthrough takeover.

---

## 🏗️ Tech Stack

- **Frontend (`/frontend`)**: React 19, TypeScript, Vite 8, Tailwind CSS v4, Vitest + Testing Library
- **Backend (`/backend`)**: Python 3.12, FastAPI, Uvicorn, Pydantic v2, Pytest
- **LLM Providers**: DeepSeek / OpenAI-compatible gateway (`deepseek-chat`) or Google Gemini (`gemini-3.5-flash` / `gemini-3.5-flash-lite`), with hot-reloaded `.env` configuration

---

## 🚀 Local Development Quickstart

### 1. Backend (`/backend`)

1. Navigate to `backend` and create a virtual environment (Python 3.12+):
   ```bash
   cd backend
   python -m venv venv
   # Windows:
   venv\Scripts\activate
   # Linux/macOS:
   source venv/bin/activate
   ```
2. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
3. Configure `.env` from `.env.example`:
   ```bash
   cp .env.example .env
   ```
   - **Option A — DeepSeek (OpenAI-compatible)**:
     ```env
     LLM_PROVIDER=openai
     OPENAI_API_KEY=your_deepseek_api_key_here
     OPENAI_BASE_URL=https://api.deepseek.com
     OPENAI_MODEL=deepseek-chat
     OPENAI_AUTHORING_MODEL=deepseek-chat
     APP_ACCESS_TOKEN=
     ```
   - **Option B — Google Gemini**:
     ```env
     LLM_PROVIDER=gemini
     GEMINI_API_KEY=your_gemini_api_key_here
     GEMINI_MODEL=gemini-3.5-flash-lite
     GEMINI_AUTHORING_MODEL=gemini-3.5-flash
     APP_ACCESS_TOKEN=
     ```
4. Start the backend server:
   ```bash
   uvicorn app.main:app --reload --port 8000
   ```
5. Run backend tests:
   ```bash
   pytest tests -v
   ```

### 2. Frontend (`/frontend`)

1. Install dependencies:
   ```bash
   cd frontend
   npm install
   ```
2. Configure `.env` from `.env.example`:
   ```bash
   cp .env.example .env
   ```
   Point to your local backend (or deployed Render backend):
   ```env
   VITE_API_BASE=http://127.0.0.1:8000
   VITE_APP_ACCESS_TOKEN=
   ```
   *(If targeting a backend with `APP_ACCESS_TOKEN` enabled, set `VITE_APP_ACCESS_TOKEN=<your_app_access_token>` to match.)*
3. Start the dev server:
   ```bash
   npm run dev
   ```
4. Run lint, build, and tests:
   ```bash
   npm run lint
   npm run build
   npm test
   ```

> **Windows One-Click Start**: Run `.\start.ps1` (or `start.bat`) from the repository root to start both backend (`:8000`) and frontend (`:5173`).

---

## ☁️ Cloud Deployment Architecture (Free Tier)

- **Backend on Render (Free Web Service)**:
  - **Root Directory**: `backend`
  - **Build Command**: `pip install -r requirements.txt`
  - **Start Command**: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
  - **Environment Variables**: `LLM_PROVIDER`, `OPENAI_API_KEY` (or `GEMINI_API_KEY`), `OPENAI_BASE_URL`, `OPENAI_MODEL`, `OPENAI_AUTHORING_MODEL`, `APP_ACCESS_TOKEN`, `ALLOWED_ORIGINS`.
- **Frontend on Cloudflare Workers Static Assets**:
  - Build `frontend/dist` with `VITE_API_BASE` and `VITE_APP_ACCESS_TOKEN` set in the build environment.
  - Deploy `frontend/dist` with `not_found_handling: "single-page-application"`.

---

## 📚 Project Docs

- [`AGENT_GUIDE.md`](./AGENT_GUIDE.md) — Architecture and engineering guide
- [`COLLABORATION_LOG.md`](./COLLABORATION_LOG.md) — Historical change ledger
