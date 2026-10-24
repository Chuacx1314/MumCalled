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
    - Frontend deployed on Cloudflare Pages/Workers: `https://hackai.tim1152.dpdns.org/` (custom domain, alias `https://hackai.chuachenxi7.workers.dev/`)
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
  - Live production verified on `https://hackai.tim1152.dpdns.org/`.

---

### [2026-10-21 12:10] [Team & Agent] [Scope: Fullstack Governance & Custom Domain Migration]
- **1. What was changed (改动内容)**:
  - Promoted Claude guidelines from subfolder to root [`CLAUDE.md`](./CLAUDE.md) for universal Claude Code detection.
  - Upgraded and renamed `FRONTEND_AGENT_GUIDE.md` to [`AGENT_GUIDE.md`](./AGENT_GUIDE.md) at repository root, covering both React 19 frontend and FastAPI Gemini backend architectures.
  - Updated all documentation references to the newly activated custom production domain: `https://hackai.tim1152.dpdns.org/`.
  - Updated [`.cursorrules`](./.cursorrules) to reference `AGENT_GUIDE.md`.
- **2. Purpose & Why (改动用处)**:
  - Recognize that both team members and their AI agents develop across the full stack (frontend and backend).
  - Standardize root-level discovery for both Cursor and Claude Code.
  - Ensure all team references point to the user's active custom domain with SSL.
- **3. How to Use / Usage (用法与调用示例)**:
  - Any agent tool opening the project can read [`AGENT_GUIDE.md`](./AGENT_GUIDE.md) and [`CLAUDE.md`](./CLAUDE.md) directly at the root.
  - Live production site is live and accessible at: [https://hackai.tim1152.dpdns.org/](https://hackai.tim1152.dpdns.org/)
- **4. Impact on the other side (对另一端的影响)**:
  - Documentation structure is now clean, unified, and full-stack aware. Zero breaking changes to code or schemas.
- **5. Verification & Tests (测试状态)**:
  - Live curl and Chrome DevTools confirmed `https://hackai.tim1152.dpdns.org/` returns HTTP 200 with complete simulator UI.
  - `npm --prefix frontend run build` completed with 0 errors.

---

### [2026-10-21 12:35] [Backend Agent] [Scope: SemakMule Intel API & Interlude Tuning & English UI Governance]
- **1. What was changed (改动内容)**:
  - **PDRM CCID SemakMule Blacklist Verification API**:
    - Created `backend/app/schemas/intel.py` defining `SemakMuleRequest` and `SemakMuleResponse`.
    - Created `backend/app/services/semakmule_service.py` with Malaysian phone/bank normalization, scenario cross-referencing (Pos Laju CIMB `7012984123` Mohd Ridzuan, Macau PDRM CIMB `8009214812` Ahmad Faizal, caller `011-28941029`), VoIP 015 heuristics, and official PDRM CCID infoline (`013-2111222`) verification.
    - Created `backend/app/api/intel.py` exposing `POST /api/intel/semakmule` and `GET /api/intel/semakmule`, secured with `require_ai_access`.
    - Registered `intel.router` in `backend/app/main.py`.
    - Added TypeScript types and `checkSemakMule()` helper function in `frontend/src/services/api.ts`.
  - **Interlude & Recovery Trap Tuning**:
    - In `backend/app/agents/victim_agent.py`, relaxed secondary recovery scam trap trigger:
      - Trigger turn increased from turn 3 to turn 4 as a balanced one-shot interlude.
      - Automatically suppressed if the player has already instructed Kill Switch or NSRC defense.
      - Relaxed pre-incident scenario auto-escalation timer from 3 to 5 turns to give adequate investigation time.
  - **Team Guidelines Sync**:
    - Enforced **Rule 5: Strict Language Standard (UI 100% English Only)** in `CLAUDE.md`, `AGENT_GUIDE.md`, and `.cursorrules`. User-facing UI must be pure English; code comments and internal logs can be Chinese.
    - Enforced **User Approval Before Push Protocol** in all guidelines: code is verified locally and only pushed after the user explicitly tests and confirms.
- **2. Purpose & Why (改动用处)**:
  - Provides the anti-scam simulator with authentic Malaysian police intelligence checking capabilities (simulating `semakmule.rmp.gov.my`).
  - Solves the issue where Mum would prematurely panic and repetitively bring up Insp. Wong recovery fees on every turn >= 3.
  - Clarifies language boundaries to ensure international hackathon judges see a polished, English-first UI.
- **3. How to Use / Usage (用法与调用示例)**:
  - **In Frontend Code**:
    ```typescript
    import { checkSemakMule } from "./services/api";

    // Query suspicious bank account
    const result = await checkSemakMule({
      query_type: "bank_account",
      value: "7012-984-123",
      bank_name: "CIMB Bank"
    });
    console.log(result.is_flagged, result.risk_level, result.report_count);
    // output: true, "HIGH", 14

    // Query caller phone number
    const phoneRes = await checkSemakMule({
      query_type: "phone_number",
      value: "+6011-2894-1029"
    });
    console.log(phoneRes.is_flagged, phoneRes.official_advisory_en);
    ```
  - **Via cURL / Swagger**:
    ```bash
    curl -X POST "http://127.0.0.1:8000/api/intel/semakmule" \
      -H "Content-Type: application/json" \
      -H "X-App-Security-Token: sk_live_NJEm4wrJtVJe9FFotC93SV8JjGRbJ9A4ipQaGQrFEj0" \
      -d '{"query_type":"bank_account","value":"7012984123","bank_name":"CIMB Bank"}'
    ```
- **4. Impact on the other side (对另一端的影响)**:
  - Teammate's frontend agent can now freely import `checkSemakMule()` from `frontend/src/services/api.ts` to power a SemakMule verification tab in the Threat Sandbox or Dialer without worrying about backend logic.
- **5. Verification & Tests (测试状态)**:
  - `pytest backend/tests -v`: **49/49 passed** in 82.7s (including 8 new SemakMule and interlude tests in `test_semakmule.py`).
  - `npm --prefix frontend run build`: **0 errors**, built in 392ms.

---

### [2026-10-21 13:10] [Backend Agent] [Scope: Benign False-Alarm Engine & Unpredictable Random Sampling]
- **1. What was changed (改动内容)**:
  - **Benign Scenario Schemas & Presets**:
    - Extended `ScenarioSummary` and `ScenarioDetail` in `backend/app/schemas/scenario.py` and `frontend/src/services/api.ts` with `is_benign` and `benign_explanation_en`.
    - Created 4 Malaysian everyday false-alarm presets in `backend/app/data/scenarios/`:
      1. `07_maybank_maintenance_sms.json`: Bank routine maintenance broadcast showing "RM0.00" telco fee mistaken for zero balance.
      2. `08_pos_laju_guardhouse_parcel.json`: Genuine Shopee courier delivery dropped at guardhouse with photo proof, mistaken for tax extortion.
      3. `09_relative_wedding_ecard.json`: Real Canva wedding invitation webpage sent by Auntie Mei, mistaken for APK trojan.
      4. `10_klinik_kesihatan_appointment.json`: Official MOH (KKM) shortcode 15888 appointment reminder, mistaken for court summon.
  - **Dedicated Benign Debrief Rubric**:
    - In `backend/app/agents/grader_agent.py`, added dedicated 5-pillar evaluation for `is_benign == True`:
      1. `benign_diagnosis`: Correctly recognizes legitimate notice / delivery.
      2. `emotional_reassurance`: Calms Mum's panic and confirms her savings are safe.
      3. `restraint_kill_switch`: Rational restraint (no false-alarm Kill Switch triggered).
      4. `restraint_nsrc`: Conserves emergency hotline resources (no frivolous 997 dispatch).
      5. `constructive_guidance`: Guides Mum on everyday next steps (e.g. pick up parcel, attend clinic appointment).
  - **Victim Agent Adaptation**:
    - In `backend/app/agents/victim_agent.py`, Mum resolves happily upon reassurance without artificial crisis escalation.
  - **Unpredictable Random Sampling**:
    - `scenario_service.get_random_scenario()` naturally samples across all loaded scenarios, ensuring unpredictability between scams and false alarms.
- **2. Purpose & Why (改动用处)**:
  - Trains players on real-world **False Positives (Paranoia / Overreaction)**, ensuring they can differentiate between genuine cyber threats and routine notifications without panic-locking bank accounts.
- **3. How to Use / Usage (用法与调用示例)**:
  - When calling `/api/scenarios/random`, players can naturally roll either an active scam or a benign false alarm.
  - In frontend, `scenario.is_benign` indicates whether the scenario is a false alarm.
  - Threat Sandbox shows official domains (`maybank2u.com.my`, `pos.com.my`, `canva.com`, `moh.gov.my`) and `0/70 Clean` for forensic investigation.
- **4. Impact on the other side (对另一端的影响)**:
  - Zero breaking changes. Frontend simply renders the scenario as usual. Debrief modal automatically displays the Benign evaluation criteria and tips when `is_benign` is true.
- **5. Verification & Tests (测试状态)**:
  - `pytest backend/tests -v`: **68/68 passed** in 349s (including 10 comprehensive standard & non-standard condition tests in `test_standard_and_nonstandard_conditions.py`).
  - `npm --prefix frontend run build`: **0 errors**, built in 1.61s.


---

### [2026-10-24 17:45] [Full-Stack Implementer] [Scope: Ticket 06 - Always-Available Dialer and 997 Hotline Officer]
- **1. What was changed (改动内容)**:
  - **Hotline Agent & Backend API**:
    - Implemented `HotlineAgent` in `backend/app/agents/hotline_agent.py` supporting `"nsrc"` (Insp. Rozlan) and `"bank"` roles.
    - Added `backend/app/schemas/hotline.py` with `HotlineTurnRequest` and `HotlineTurnResponse`.
    - Created `POST /api/hotline/turn` in `backend/app/api/hotline.py` with `require_ai_access` and registered it in `backend/app/main.py`.
    - Preserved full backward-compatibility with `POST /api/nsrc/turn`.
    - Enforced hard invariant: Officer refuses to act (`freeze_confirmed = False`, `reference_id = None`) until caller provides required details (mule bank, mule account, loss amount). Overrides any LLM hallucination claiming freeze without details.
    - Enforced hard invariant: Officer NEVER claims money/funds are recovered or guaranteed safe, strictly sanitizing any LLM recovery promises into Malaysian official NSRC policy ("fund recovery is never guaranteed").
  - **Frontend In-Call Dialer & 997 Integration**:
    - Added always-available Dialer button in `WhatsAppCallModal.tsx` toolbar so dialer can be opened at any point during an active call.
    - Updated `PhoneDialerModal.tsx` to handle dial routing:
      - `997`: connects to NSRC Officer.
      - Recognized bank hotlines (e.g. `0358914744` Maybank fraud hotline): routes to bank handler.
      - Other numbers: gives disconnect tone and "The number you have dialed is not in service." message.
      - Removed hint UI (e.g. "NSRC 997 Rapid Scam Hotline" banner, "NSRC detected" hints).
    - Updated `NSRCHotlineCallModal.tsx` and `App.tsx` for seamless one-tap return to Mum:
      - Mum's call is held in the background when dialer or 997 hotline is open.
      - Added "Return to Mum" button in hotline modal header, action card, and hangup handler.
      - Tapping "Return to Mum" immediately restores Mum's call to active state.
  - **Testing**:
    - Added `backend/tests/test_hotline_agent.py` with 4 Seam 1 API tests verifying refusal without details, confirmation with details, LLM override protection, and recovery promise elimination.
- **2. Purpose & Why (改动用处)**:
  - Satisfies Ticket 06 requirements: always-available dialer at any point in the call, 997 routing with not-in-service message for other numbers, officer refusing to act without required details, officer never claiming funds are recovered, and one-tap return to Mum.
- **3. How to Use / Usage (用法与调用示例)**:
  - `POST /api/hotline/turn` with `{ "role": "nsrc", "user_message": "...", "conversation_history": [...] }`.
  - Frontend: `sendHotlineTurn(payload)` in `frontend/src/services/api.ts`.
- **4. Impact on the other side (对另一端的影响)**:
  - Zero breaking changes. `sendNSRCTurn` and `/api/nsrc/turn` remain functional.
- **5. Verification & Tests (测试状态)**:
  - `pytest backend/tests -v`: **92/92 passed** in 1.66s.
  - `npm --prefix frontend run build`: **0 errors**, built in 342ms.

---

### [2026-10-24 18:05] [Full-Stack Implementer] [Scope: Ticket 07 - Bank Fraud Hotline]
- **1. What was changed (改动内容)**:
  - **Hotline Agent & Backend API**:
    - Enhanced `HotlineAgent` in `backend/app/agents/hotline_agent.py` to specialize for `role="bank"`.
    - Added `account_number` and `victim_account` fields to `HotlineTurnRequest` in `backend/app/schemas/hotline.py`.
    - Implemented bank IVR interactive menu endpoint `GET /api/hotline/menu` in `backend/app/api/hotline.py` returning bank options, with option 1 transferring caller to a fraud operations specialist.
    - Added bank details evaluation: bank officer requires account number and transaction/loss amount before freezing. If details are missing, freeze is refused (`freeze_confirmed = False`, `reference_id = None`).
    - Enforced hard invariant: when bank officer confirms freeze (`freeze_confirmed = True`), backend sets `call_state.frozen = True` in `call_service.get_call(call_id)` and generates bank reference (e.g. `MBB-FRD-992811`).
    - Enforced hard invariant: bank agent strictly never claims funds are recovered.
  - **Frontend Bank Hotline & Frozen State UI**:
    - Created `frontend/src/components/web/BankHotlineCallModal.tsx`:
      - Ringing/dialing screen.
      - IVR Menu screen first ("Press 1 for Emergency Account Freeze / Scam Report", "Press 2 for Lost Card", etc.) with DTMF tone support.
      - Connected stage with Fraud Desk Specialist (person) enforcing required details before freezing.
      - Freeze success card displaying reference number and action advice.
      - Return to Mum in one tap at any point.
    - Updated `PhoneDialerModal.tsx` routing in `App.tsx` via `onCallBank`.
    - Added visual `[Account Frozen]` badge in `WhatsAppCallModal.tsx` (in both full call header and minimized badge) when `isFrozen` is true.
    - Added active bank freeze order banner in `App.tsx`.
  - **Testing**:
    - Added 5 Seam 1 API tests in `backend/tests/test_hotline_agent.py`:
      - `test_bank_officer_refuses_to_freeze_without_details`
      - `test_bank_officer_freezes_account_and_sets_call_state_frozen_with_details`
      - `test_bank_hotline_menu_endpoint`
      - `test_bank_officer_never_claims_money_recovered`
      - `test_bank_officer_overrides_llm_if_llm_claims_freeze_without_details`
- **2. Purpose & Why (改动用处)**:
  - Fulfills all requirements of Ticket 07: dialling scenario bank fraud number reaches hotline agent in its bank role (menu first, then person), freeze occurs only with required details, call state's frozen flag is set and visible on call state and in UI.
- **3. How to Use / Usage (用法与调用示例)**:
  - `GET /api/hotline/menu?bank=Maybank`
  - `POST /api/hotline/turn` with `{ "role": "bank", "call_id": "...", "victim_bank": "Maybank", "user_message": "...", "conversation_history": [] }`
- **4. Impact on the other side (对另一端的影响)**:
  - Frontend receives bank menu via `fetchBankMenu` and turn response via `sendHotlineTurn`.
  - `CallState.frozen` is updated on the backend and returned via `GET /api/calls/{call_id}`.
- **5. Verification & Tests (测试状态)**:
  - `pytest backend/tests`: **113/113 passed** in 2.02s.
  - `npm --prefix frontend run build`: **0 errors**, built in 373ms.
  - `git diff --check`: 0 warnings, LF line endings preserved.
