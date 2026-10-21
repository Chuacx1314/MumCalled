# Mum Called: Scam Response Simulator 🛡️🇲🇾

> **Track 3: Scam Defence & Awareness Hackathon Project**  
> An interactive multi-agent cyber crisis defense training simulator designed for Malaysian families. Players navigate high-stress scam scenarios (impersonation, fake APKs, FPX phishing), investigate digital evidence in a threat sandbox, activate bank kill-switches, and coordinate with the National Scam Response Centre (NSRC 997).

---

## 👥 Team & AI Agent Collaboration Protocol

- **Central Change Ledger**: [`COLLABORATION_LOG.md`](./COLLABORATION_LOG.md) (All changes, usage, and schema diffs are recorded here)
- **Full-Stack Agent Guide**: [`AGENT_GUIDE.md`](./AGENT_GUIDE.md), [`CLAUDE.md`](./CLAUDE.md) & [`.cursorrules`](./.cursorrules)
- **Frontend / UI**: Maintained under `/frontend` (React 19 + Vite 8 + Tailwind CSS v4)
- **Backend / AI Engine**: Maintained under `/backend` (FastAPI + Google Gemini Dual-Tier 3.x Flash Architecture)
- **Live Production URL**: [https://hackai.tim1152.dpdns.org/](https://hackai.tim1152.dpdns.org/) (Custom Domain with Cloudflare CDN)
- **Live Backend API**: [https://hackai-backend-9ltl.onrender.com](https://hackai-backend-9ltl.onrender.com) (Swagger Docs: [/docs](https://hackai-backend-9ltl.onrender.com/docs))

---

## 🚀 Quickstart for UI Teammate (Zero-Python Setup)

If you are developing the UI, you **do NOT need to install Python or configure Gemini API keys**. You can point your local frontend to the deployed cloud backend:

1. Enter the frontend directory:
   ```bash
   cd frontend
   npm install
   ```
2. Configure environment:
   - Copy `.env.example` to `.env`:
     ```bash
     cp .env.example .env
     ```
   - In `.env`, set:
     ```env
     VITE_API_BASE=https://hackai-backend-9ltl.onrender.com
     VITE_APP_ACCESS_TOKEN=sk_live_NJEm4wrJtVJe9FFotC93SV8JjGRbJ9A4ipQaGQrFEj0
     ```

3. Start the dev server:
   ```bash
   npm run dev
   ```
4. Build check:
   ```bash
   npm run build
   ```

---

## 🛠️ Quickstart for Backend Developer

1. Enter the backend directory:
   ```bash
   cd backend
   ```
2. Create and activate a Python virtual environment (Python 3.12+):
   ```bash
   python -m venv venv
   # Windows:
   venv\Scripts\activate
   # Linux/macOS:
   source venv/bin/activate
   ```
3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Configure `.env`:
   - Copy `.env.example` to `.env`:
     ```bash
     cp .env.example .env
     ```
   - Fill in your `GEMINI_API_KEY` (from Google AI Studio).
   - Defaults:
     - `GEMINI_MODEL=gemini-3.5-flash-lite` (Ultra-low latency for real-time voice calls)
     - `GEMINI_AUTHORING_MODEL=gemini-3.5-flash` (High-reasoning model for threat authoring)
5. Start backend server:
   ```bash
   uvicorn app.main:app --reload --port 8000
   ```
6. Run tests:
   ```bash
   pytest tests -v
   ```

---

## ☁️ Cloud Deployment Guide

### A. Deploy Backend (FastAPI)

#### Option 1: Railway (Recommended)
1. Link your GitHub repository in [Railway](https://railway.app).
2. Set **Root Directory** to `backend`.
3. Add Environment Variables in Railway Dashboard:
   - `GEMINI_API_KEY`: `your_key_here`
   - `GEMINI_MODEL`: `gemini-3.5-flash-lite`
   - `GEMINI_AUTHORING_MODEL`: `gemini-3.5-flash`
4. Railway will automatically use `Dockerfile` or `Procfile` and generate a public HTTPS URL (`https://xxx.up.railway.app`).

#### Option 2: Render
1. Create a **Web Service** in [Render](https://render.com).
2. Set **Root Directory** to `backend`.
3. Build Command: `pip install -r requirements.txt`
4. Start Command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
5. Add environment variables under Environment tab.

---

### B. Deploy Frontend (React + Vite)

#### Vercel / Cloudflare Pages / Netlify
1. Link the repository on [Vercel](https://vercel.com).
2. Set **Root Directory** to `frontend`.
3. Framework Preset: `Vite`.
4. Build Command: `npm run build`.
5. Output Directory: `dist`.
6. Add Environment Variable:
   - `VITE_API_BASE`: `https://your-deployed-backend-url`
7. Click **Deploy**.
