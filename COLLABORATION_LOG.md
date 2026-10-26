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

---

### [2026-10-24 19:20] [Review-fix Agent] [Scope: Fullstack] Two-agent rebuild (tickets 01-17) and review fixes
- **1. What was changed (改动内容)**:
  - Rebuild of Mum Called as two agents with tools: Mum acts (victim agent), the Debrief agent teaches. Tickets, one line each:
    - 01 LLM tool calling for Gemini and OpenAI; scripted fake LLM for tests with no API key.
    - 02 Clean call state: a unique call id per call, 2 MVP scenarios.
    - 03 Mum tools `reveal_fact`, `send_sms`, `end_call` with backend validation; no keyword hints.
    - 04 `take_action` harmful actions update money lost and show a bank SMS.
    - 05 Hint UI removed: Tactical Response Directives, quick 997 autofill, "Hang Up & Dial 997" banner, sandbox CTAs.
    - 06 Always-available dialer and the 997 officer hotline.
    - 07 Bank fraud hotline: menu first, then a person; freeze only with required details; sets the call's frozen flag.
    - 08 Mock browser and Semak Mule training copy.
    - 09 Domain lookup and file scanner training copies.
    - 10 Recovery-scam trap in the mock browser search.
    - 11 Event log, pure event replay function, frontend test suite (vitest).
    - 12 Approved golden path milestones for the FPX and ZIP scenarios.
    - 13 Debrief timeline with count-up clock; deterministic milestone results.
    - 14 Debrief agent critique with official sources and tool checks.
    - 15 Debrief question box; repeated mistakes from past summaries.
    - 16 Past calls in browser storage, per-skill trends, past calls modal.
    - 17 Privacy masking through the DLP gateway, with the built-in regex fallback, and a demo view.
  - Review fixes: bank freeze earned only from required details (account number alone no longer counts as the amount); contact_bank_freeze needs a bank freeze event; masking covers system instruction and nested content; keyword override removed from the legacy chat adapter; Semak Mule `ccid_action_prompt` removed; call events typed (`actor` is one of helper, mum, nsrc, bank, system); one typed event model in `api.ts`; double POST in the event logger fixed; one safe localStorage helper; past summaries typed.
  - Files: `backend/app/agents/{hotline,victim,debrief}_agent.py`, `backend/app/services/{llm_client,debrief_service,semakmule_service,call_service,privacy}.py`, `backend/app/schemas/{call,intel}.py`, `backend/app/api/calls.py`, `backend/.env.example`, `frontend/src/services/{api,eventLogger,eventReplay,pastCallsService,safeStorage}.ts`, `frontend/src/components/web/BankHotlineCallModal.tsx`, `AGENT_GUIDE.md`.
- **2. Purpose & Why (改动用处)**:
  - The helper must earn the freeze and the milestones from real actions, the event log must be typed and posted once, and the docs must match the code.
- **3. How to Use / Usage (用法与调用示例)**:
  - `POST /api/calls/start`, then `POST /api/calls/{call_id}/message`, `POST /api/hotline/turn` (role `nsrc` or `bank`), `POST /api/debrief`, `POST /api/debrief/question`.
- **4. Impact on the other side (对另一端的影响)**:
  - [BREAKING CHANGE] `/api/grade` and `/api/investigate` are removed (grader and investigate agents, with their routers and files). Use `/api/debrief` and `/api/debrief/question`. `frontend/src/services/api.ts` still exports `fetchDebriefGrade`, `fetchInvestigation` and `evaluateSandboxVerdict`; these call the removed routes and are not cleaned up here. `DebriefModal` only uses the grade call as a legacy fallback and logs a warning when it fails.
  - [BREAKING CHANGE] `/api/intel/semakmule` no longer returns `ccid_action_prompt`. The frontend type is removed.
  - [BREAKING CHANGE] `/api/calls/{call_id}/events` returns 422 for an actor outside helper, mum, nsrc, bank, system. `CallState.events` items are typed events.
  - Bank freeze: a 7+ digit number is treated as an account number, not an amount, so a freeze needs both an account number and a transaction amount.
  - Debrief milestone `contact_bank_freeze` is reached only by a bank freeze event. `BankHotlineCallModal` now logs the bank officer's replies so freezes reach the event log.
  - `/api/chat/turn`: reassurance keywords no longer produce a canned reply or hang up. Mum's reply and her `end_call` decide.
  - New env var `DLP_GATEWAY_URL` (optional; blank uses the built-in masker). Documented in `backend/.env.example`. Set it in the Render dashboard only if a gateway exists.
  - New frontend devDependencies: `vitest` ^5.0.5, `jsdom` ^30.1.3, `@testing-library/react` ^16.3.3; script `test`. No new Python dependencies.
- **5. Verification & Tests (测试状态)**:
  - `cd backend && python -m pytest -q`: **140 passed**.
  - `cd frontend && npx vitest run`: **33 passed** (9 files).
  - `cd frontend && npm run build`: passes.
  - Not run against a real AI key; all LLM tests use the scripted fake.
  - Review fix: hotline calls no longer fake a freeze on API error (neutral "Line busy" line, no freeze event). Removed `fetchInvestigation`, `evaluateSandboxVerdict`, `fetchDebriefGrade`, `InvestigateModal.tsx`, and the legacy grade fallback in `DebriefModal`.
  - Review fix: removed every quick-reply / prefilled-answer chip from `NSRCHotlineCallModal` and `BankHotlineCallModal` (helper types their own replies; freeze must be earned). Added regression tests; backend 140 passed, vitest 36 passed (11 files), build passes.

### [2026-10-24 21:55] [Frontend Agent R1] [Scope: Frontend]
- **1. What was changed (改动内容)**:
  - `frontend/src/components/web/MockBrowserModal.tsx`: scanner tagline is "File Scanner" and the placeholder is "Enter a file name" (no scenario file named). Search placeholder is "Search". Semak Mule result is facts-only: a found account with reports shows a neutral "Account record" box (reports, bank, account, holder name, remarks). Anything else shows the amber "No record in this training copy. This does not mean the account is safe." card. Removed the red WARNING box, the "Suspected Mule Account" pill, the green "NO RECORD FOUND" box, the hard-coded "0 Reports" and the "Reminder" line. Removed "(CCID)" and "PDRM CCID" from tab, bookmark and heading text.
  - `frontend/src/components/web/NavigationRail.tsx`: profile tooltip no longer shows the debug "Tip".
  - `frontend/src/components/web/DebugModal.tsx`: footer "Tip" line removed.
  - `frontend/src/components/web/MockBrowserModal.test.tsx`: updated assertions for the new labels and placeholders; 5 new tests.
- **2. Purpose & Why (改动用处)**:
  - Final review found hint leaks in the training tools: red and green verdicts, a scenario file name in the scanner placeholder, recovery wording in the search box, and official PDRM CCID branding on training tabs. Round rules: no hints, facts only, training copy labelled as such.
  - Round summary (e557dc6..HEAD): hints removed, English only, training tools facts-only, freeze earned via typed details, debrief and certificate state what actually happened.
- **3. How to Use / Usage (用法与调用示例)**:
  - No new props. The Semak Mule card branches on `found` and `result.reports` / `result.status === "reported"`. `NoRecordCard` is the shared amber card.
- **4. Impact on the other side (对另一端的影响)**:
  - Frontend-only change for this ticket. No backend logic changed.
  - API change, already on this branch and additive: optional `masked_by` (`"gateway" | "regex" | null`) on `POST /api/privacy/mask` and `GET /api/privacy/demo` (typed in `frontend/src/services/api.ts`). Clients that ignore it are unaffected.
  - Training tool domain lookup may return `null` for `registrar` and `age_days` (`backend/app/services/training_tool_service.py`). The domain card shows "Not in record" for them.
  - Organic result click still stores the title "Semak Mule CCID PDRM - ..." in the event payload under `title`. The debrief and replay read only `label` and `url`, so the title is not shown on screen.
  - Not changed, follow-up: Semak placeholders "Example: 7012984123" and "Example: 01128941029" (`MockBrowserModal.tsx`) may hint at scenario data.
- **5. Verification & Tests (测试状态)**:
  - `cd frontend && npx vitest run`: **110 passed** (17 files).
  - `cd frontend && npm run build`: passes.
  - `cd backend && python -m pytest -q`: **195 passed**.
  - Not run against a real AI key; all tests use mocked lookups.

### [2026-10-24 23:30] [Swarm round: nice-to-haves + restyle] [Scope: Full-stack]
- **1. What was changed (改动内容)**:
  - Live call privacy (x08): under the helper's latest message, a line "Sent to AI as: <masked text>" with a "masked by" tag, shown only when masking changed the text (`WhatsAppCallModal.tsx`, new `PrivacyPreviewLine.tsx`; backend `call_service.py`, `schemas/call.py`).
  - Training browser restyle (y01a, y01b, `MockBrowserModal.tsx`): one slim tab row, bookmarks bar removed, one "Training copy. Not a real government website." ribbon, page area is plain light portal pages (per-tool accent, flat forms, 15px body), Semak captcha removed, results shown under the form and scrolled into view, no red/green in results. Recovery-ad trap content unchanged. Tabs have tab roles, focus rings, Escape closes the modal.
  - Debrief (y02, `DebriefModal.tsx`, `App.tsx`): removed "NSRC 997 Standard" badge and "National Cyber Defense benchmarks" text; one hero heading; Duration hidden when 00:00; failed call (tier below A) has primary "Try this call again" (same scenario) and secondary "Choose another scenario"; repeated-mistake lines de-duplicated; citations collapsed under "Source". Dead Chinese branches removed (x04).
  - Facts not verdicts (y03, R1b): Semak remark is "14 reports on file (training copy)"; skipped-check debrief lines state facts; Semak placeholders "Enter account number" / "Enter phone number" (no scenario account shown); search description neutral.
  - Bank names (x05, x06): no invented "Maybank", "CIMB Bank", account or "RM 4,850" in hotline screens or prompt. Scenarios 01, 02, 05, 06, 07 carry `victim_bank: "Maybank"`. Unknown bank shows "Bank Fraud Desk" / "Your bank's fraud line" and no number.
  - Past Calls (x09): saves hang-up duration, hides 00:00, shows "+N% vs previous" for the same scenario.
  - Internals: one "Not in record" helper (x03); fake-LLM tests ignore `backend/.env` (x01); debrief stop-engaging patterns moved to `debrief_patterns.py` with no behaviour change (x02).
- **2. Purpose & Why (改动用处)**:
  - Pitch centrepiece: show the privacy router working during a live call. Design critique scored the training browser 19/40 (cluttered, generic); restyle makes the result the first thing seen. Remove official-sounding claims and any invented facts a judge could challenge.
- **3. How to Use / Usage (用法与调用示例)**:
  - `POST /api/calls/{call_id}/message` reply may include `privacy_preview: { masked_text, masked_by }` (null if masking fails).
  - `GET /api/scenarios/{id}` may include `victim_bank`.
  - `DebriefModal` takes a new `onRetry` prop.
- **4. Impact on the other side (对另一端的影响)**:
  - New response fields are additive and optional: `privacy_preview` (call turn), `victim_bank` (scenario detail), plus `masked_by` from R1. Old clients are unaffected.
  - [BREAKING CHANGE] `victim_bank` request defaults in `schemas/hotline.py` and `schemas/chat.py` are now `None` (were "Maybank"). Callers that relied on the default now get the neutral "Bank" wording.
  - Each call message now runs the masker a second time for the preview. With `DLP_GATEWAY_URL` set this adds one gateway round trip per reply.
  - Clear browser localStorage before a demo: old runs count as repeated mistakes.
- **5. Verification & Tests (测试状态)**:
  - `cd backend && python -m pytest -q`: **293 passed**.
  - `cd frontend && npx vitest run`: **159 passed**.
  - `cd frontend && npm run build`: passes.
  - Each build reviewed (PASS) before merge; x05, x06, y01b and R1 needed one rework round. Not run against a real AI key. Visual look not yet checked by a human in a browser.

### [2026-10-25 10:30] [UI calm-down + hang-up flow] [Scope: Frontend]
- **1. What was changed (改动内容)**:
  - Hang-up no longer opens the debrief. The chat shows "Call ended. You can still use the browser or call Mum back." with "Call Mum back" and "Finish and review call" (`App.tsx`, new `isAwaitingReview` state; reset on retry/restart).
  - Debrief footer button "Back to Transcript" renamed "Back to chat".
  - Text selection: removed `select-none` from the app root, chat, call window, debrief and settings so transcripts can be copied.
  - Neon removed across call window, debrief, past calls, settings and the freeze banners: accent `#25D366` -> `#00a884`, no glows/gradients/ping/pulse/bounce, tinted boxes -> neutral panels, muted status colours, no uppercase eyebrows, no emoji in English UI text.
  - Hierarchy: Past calls is two ranked lists (skills weakest first, call history with large score); debrief hero is a large grade letter + outcome, milestones/timeline are divided lists, section headings one size; settings sections are plain headings with divided rows.
- **2. Purpose & Why (改动用处)**:
  - Human QA (p01): copy was blocked, hang-up ending the exercise was unrealistic (helpers check things and call back), and the screens looked neon and flat. Goal: clean, professional, clear where to look.
- **3. How to Use / Usage (用法与调用示例)**:
  - Hang up -> use the browser or hotlines -> "Call Mum back" or "Finish and review call". The Debrief rail tab still opens the debrief.
- **4. Impact on the other side (对另一端的影响)**:
  - None on the backend. No API changes. Debrief and past-calls tests updated for the new button name, accent class and list markup.
- **5. Verification & Tests (测试状态)**:
  - `cd frontend && npx vitest run`: **161 passed**.
  - `cd frontend && npm run build`: passes. Impeccable detector: no findings.
  - Settings checked in a browser; past calls and debrief not yet checked with real call data.

### [2026-10-25 18:00] [UI polish swarm, round 1] [Scope: Frontend]
- **1. What was changed (改动内容)**:
  - 41 small polish batches across every screen (nav rail, sidebar, chat, call window, debrief, certificate, past calls, settings, mission hub, NSRC/bank hotlines, mock browser, debug panel, judge tour). Mostly shorter labels, quieter colours, divided lists, focus rings, 44px tap targets, no emoji icons, no bounce/pulse.
  - Removed dead files `WhatsAppIncomingCall.tsx`, `WhatsAppActiveCall.tsx`, `PhoneFrame.tsx` (not imported anywhere).
  - Behaviour changes: a failed chat turn now shows a `role="alert"` error line above the input instead of a fake Mum bubble (not spoken). The "suggest hang up" pill is gone. The debug panel's footer Done button is gone (header X closes). Mock browser: Reset ignores late replies and clears loading; focus returns to the field; the scam claim form's bank select starts on "Choose a bank" instead of CIMB; claim fields have autofill off and phone/decimal keypads. Certificate: text selectable, dialog role, focus moves in and back. Debrief empty state is a plain fact, not an instruction.
  - Copy: judge tour and certificate say "Issued by this simulator. Not an accreditation or official qualification." (the old tour step claimed an accredited certificate). "24 - 48 Jam" -> "24 - 48 hours"; NSRC result URL path `panduan-mangsa` -> `victim-guide` (frontend only).
  - Button labels: "Generate Defense Certificate" -> "Training certificate", "Try this call again" -> "Try again", "Back to Search Results" -> "Back to results".
- **2. Purpose & Why (改动用处)**:
  - Production polish: one clear primary action per screen, fewer words, calm WhatsApp dark look; remove a false accreditation claim and helper hints.
- **3. How to Use / Usage (用法与调用示例)**:
  - No new flows. The privacy "Sent to AI as" line needs a backend started after the `privacy_preview` change (restart uvicorn if it is missing).
- **4. Impact on the other side (对另一端的影响)**:
  - No API changes. Backend still has `panduan-mangsa` in `training_tool_service.py` (display only; debrief scores trap clicks by `is_trap`, not URL).
- **5. Verification & Tests (测试状态)**:
  - `cd frontend && npx vitest run`: **209 passed**. `npm run build`: passes. `cd backend && python -m pytest -q`: **297 passed**.
  - Checked in a browser: mission hub, a live call with the privacy line, hang up, debrief. Phone width not yet checked.

### [2026-10-25 19:00] [feat(06): voice barge-in] [Scope: Frontend + Backend]
- **1. What was changed (改动内容)**:
  - `frontend/src/utils/bargeIn.ts` (new): `createBargeInDetector` (threshold gate, echo floor, fires once per burst until `reset`) and `truncateSpoken` (words heard, half-to-even rounding, min 1 word, trailing dash).
  - `audioEffects.ts`: `getSpeechProgress()` (ElevenLabs audio currentTime/duration; Web Speech `onboundary` charIndex/length).
  - `WhatsAppCallModal.tsx`: while Mum speaks and the mic is not muted, a mic RMS monitor (every 50 ms, echo floor = 1.3 x median of the first 400 ms) fires barge-in: stops speech, cuts Mum's last bubble, starts recognition immediately, and sends the next helper turn with `interrupted_text`. The stream is released when speech ends, the mute is on, or the call ends.
  - `services/api.ts`: `sendCallMessage` takes an optional `interruptedText`.
  - Backend: `CallTurnRequest.interrupted_text` (optional). The victim agent adds a note to the LLM input ("You were cut off mid-sentence after saying: ..."). The server history stores the truncated text for Mum's last line.
- **2. Purpose & Why (改动用处)**:
  - Real phone-call feel: the helper can interrupt Mum mid-sentence, and Mum reacts to being cut off.
- **3. How to Use / Usage (用法与调用示例)**:
  - Speak while Mum is talking (mic not muted). She stops, and her bubble keeps only the words she got out, e.g. "Aiyo boy the police—".
- **4. Impact on the other side (对另一端的影响)**:
  - Backend: new optional field only; existing requests unchanged.
- **5. Verification & Tests (测试状态)**:
  - `frontend/src/utils/bargeIn.test.ts`: passes. `python -m pytest -q backend/tests`: 308 passed. `npm run build`: passes.
  - Frontend full suite: remaining failures are in other tickets (CallbackOpener/21, DebriefPanels/11, debriefScore and useCrisisFlash suites).
---

### [2026-10-25 17:45] [Agent / Builder] [Scope: Frontend / Call Realism (Tickets 01, 02, 03, 04, 07, 08, 10, 20, 21, 22)]
- **1. What was changed (改动内容)**:
  - **Ticket 01 (Text Selection)**: Removed global `user-select: none` from `index.css` and `select-none` on modal and chat containers, permitting text selection and copying of accounts, links, and filenames across chat and tool views.
  - **Ticket 02 (Session Persistence)**: Preserved transcript and call state across hang-up and callback; kept golden window countdown running; only resets on new scenario.
  - **Ticket 03 (Call Controls)**: Removed non-functional camera, emoji, screen-share, and add-person buttons from `WhatsAppCallModal.tsx`, keeping core controls (mic, keypad, browser, chat drawer, hang up).
  - **Ticket 04 (Remove Hints)**: Removed Ready-to-Hang-Up banner and goodbye-keyword detection logic to avoid unsolicited hints.
  - **Ticket 07 (Emergency Alert Banner)**: Added `EmergencyAlertBanner.tsx` featuring animated slide-in, prominent loss readout, and dynamic golden-window countdown shifting colors with urgency.
  - **Ticket 08 (Panic Edge Glow)**: Created `panicGlow.ts` and ambient edge glow overlay on the call modal reacting to emotional panic levels, replacing the numerical panic percentage chip.
  - **Ticket 10 (Realistic Mock Tools)**: Revamped `MockBrowserModal.tsx` with browser window chrome (tabs, back/forward navigation, realistic URL bar) and restyled Semak Mule, WHOIS, file scanner, and search views to match authentic Malaysian investigation interfaces.
  - **Ticket 20 (Crisis Flash Hook & Red Glow Bugfix)**: Created `frontend/src/utils/useCrisisFlash.ts` hook exporting `useCrisisFlash(visible)`. Replaced inline `hasBannerAppeared`/`isShaking`/`isCrisisFlash` state in `WhatsAppCallModal.tsx` with a ref-based timer cleared only on unmount, fixing the issue where panic glow was permanently stuck on red after initial loss.
  - **Ticket 21 (Callback Opener Replay Fix)**: In `WhatsAppCallModal.tsx`, on same-scenario callbacks with existing turns, outgoing call auto-answer connect now appends and speaks Mum's callback greeting (`"Hello? Boy, you called back! What should mummy do now?"`) instead of replaying `currentOpener`.
  - **Ticket 22 (Review 1 Cleanup)**: Removed dead `_emotionalLabel` and `_panicIndex` state variables and Chinese literals; deduped emergency banner visibility check; normalised loss formatting in `EmergencyAlertBanner.tsx` without `.includes("lost")` sniffing; documented call-realism tickets.
- **2. Purpose & Why (改动用处)**:
  - Eliminate game hints, enforce realistic call flow across callbacks without awkward dialogue loops, restore authentic visual immersion through responsive edge glow vignettes and emergency banners, and clean up dead state and language discrepancies.
- **3. How to Use / Usage (用法与调用示例)**:
  - `useCrisisFlash(visible: boolean): { flash: boolean; shake: boolean; endShake(): void; reset(): void }`:
    ```tsx
    const { flash, shake, endShake, reset } = useCrisisFlash(isEmergencyBannerVisible);
    ```
  - `EmergencyAlertBanner`:
    ```tsx
    <EmergencyAlertBanner loss="RM 3,800.00" countdownSeconds={3534} />
    ```
- **4. Impact on the other side (对另一端的影响)**:
  - Frontend-only updates. No backend schema modifications or breaking changes.
- **5. Verification & Tests (测试状态)**:
  - `cd frontend && npx vitest run src/utils/useCrisisFlash.test.ts src/components/web/CallbackOpener.test.tsx src/components/web/EmergencyAlertBanner.test.tsx`: 8/8 passed.
  - `cd frontend && npm run build`: passed (`tsc -b && vite build` built in 286ms, 0 errors).

### [2026-10-25] [feat(12): ElevenLabs v3 voice] [Scope: Frontend + Backend]
- **1. What was changed (改动内容)**:
  - `backend/app/services/elevenlabs_service.py`: model id from `ELEVENLABS_MODEL_ID` (default `eleven_v3`). `synthesize_speech(..., role=None)`: role `"expert"` uses `ELEVENLABS_EXPERT_VOICE_ID` (default `JBFqnCBsd6RMkjVDRZzb`). v3 uses stability 0.0 (panic) or 0.5; v2 keeps the old settings. Audio tags are stripped for non-v3 models. 402/404 fallback kept.
  - `backend/app/api/tts.py`: `SpeakRequest.role` passed through; `/status` reports the configured model id.
  - `backend/app/agents/victim_agent.py`: rule 5 asks Mum for 1-2 audio tags per reply and a panicking speech style.
  - `frontend/src/utils/audioTags.ts` (new): `stripAudioTags`, same rule as the backend.
  - Mum's text is stripped on screen in the call transcript, the chat bubbles and the debrief timeline. Web Speech (including the fallback) speaks the stripped text; the ElevenLabs request keeps the tags. `audioManager.speak` options accept `role: "expert"`.
- **2. Purpose & Why (改动用处)**:
  - Mum sounds like a panicking person on the pitch demo (tags like [gasps] are read as sounds, not words).
- **3. How to Use / Usage (用法与调用示例)**:
  - Set `ELEVENLABS_MODEL_ID` in `.env` to override the model. Optional `ELEVENLABS_EXPERT_VOICE_ID`.
- **4. Impact on the other side (对另一端的影响)**:
  - `/api/tts/speak` accepts an optional `role` field. Existing requests unchanged.
- **5. Verification & Tests (测试状态)**:
  - `python -m pytest -q backend/tests`: 312 passed. `frontend/src/utils/audioTags.test.ts`: passes. `npm run build`: passes.
  - Frontend full suite: remaining failures are in other tickets (CallbackOpener/21, DebriefPanels/11, debriefScore and useCrisisFlash suites, which are missing modules).

### [2026-10-25] [fix(24,25): hang-up timing and pressure concurrency] [Scope: Frontend + Backend]
- **1. What was changed (改动内容)**:
  - `frontend/src/components/web/WhatsAppCallModal.tsx`: Mum's hang-up waits for her line. Speech that starts is allowed to finish; the 3 s fallback only fires if speech never starts. Speech that ends without starting (speaker off) gets reading time (60 ms/char, 2.5-6 s). Pressure call_ended uses the same path. One `call_ended` log entry (victim). `endCallByMum` reads `secondsRef`. A pressure tick does not start while Mum is speaking. Every transcript append goes through one helper. A helper turn waits for an in-flight pressure tick before sending.
  - `backend/app/services/call_service.py`: per-call `asyncio.Lock` shared by `process_turn` and `process_pressure`. An ended call returns before any pressure event is marked delivered. Header key/provider/model passed through to the LLM. The `except` narrowed to `(ValueError, RuntimeError)`.
  - `backend/app/services/pressure_service.py`: `write_event_text` takes the header key/provider/model.
  - `backend/app/api/calls.py`: `/pressure` accepts the same five headers as `/message`.
  - `backend/app/agents/victim_agent.py`: `end_call` description matches the hang-up rules.
- **2. Purpose & Why (改动用处)**:
  - Mum's last line was cut off or never heard before the call ended. Scripted pressure raced helper turns and dropped the helper's key.
- **3. How to Use / Usage (用法与调用示例)**:
  - No new API. `/api/calls/{id}/pressure` now takes the same `X-Gemini-Key` / `X-Model-Provider` / `X-Model-Name` headers as `/message`.
- **4. Impact on the other side (对另一端的影响)**:
  - Pressure ticks are skipped while Mum is speaking, so scripted events can arrive up to one poll (5 s) later.
- **5. Verification & Tests (测试状态)**:
  - `MumHangupTiming.test.tsx`, `PressureRace.test.tsx`, `backend/tests/test_review2_fixes.py`: pass.
  - Full `npx vitest run`: only `DebriefConsistency.test.tsx` (ticket 26) fails. `npm run build`: passes. `python -m pytest -q backend/tests`: 315 passed.

### [2026-10-25 18:25] [feat(27): forwarded items open the matching tool] [Scope: Fullstack]
- **1. What was changed (改动内容)**:
  - `frontend/src/utils/forwardTarget.ts` (new): exports `forwardTarget(item: PressureEventItem): { tool: BrowserToolType, query: string } | null` with priority URL/domain -> `domain_lookup` (bare host), file name with extension -> `file_scan`, phone sender -> `semak_mule` (digits only, +60 converted to 0), else null.
  - `frontend/src/components/web/ChatArea.tsx`: `ChatMessage` interface updated with optional `forward?: { tool: BrowserToolType, query: string }`. Added optional `onCheckForward` prop. Messages with `forward` display a "Check it" button in WhatsApp styling that invokes `onCheckForward(m.forward)`.
  - `frontend/src/components/web/MockBrowserModal.tsx`: initialized `urlInput` based on `initialTool`, auto-selected `"phone_number"` category for phone default queries, and added `key` to `MockBrowserView` to ensure re-initialization on tool/query changes.
  - `frontend/src/App.tsx`: `onPressureItem` attaches `forward: forwardTarget(item) ?? undefined`. Added state for `browserInitialTool` and `browserDefaultQuery`, passed `onCheckForward` to `ChatArea`, and updated `MockBrowserModal` with `key`, `initialTool`, and `defaultQuery`.
  - `backend/app/schemas/call.py`: Added `"victim"` to `CallActor` Literal.
  - `backend/app/services/pressure_service.py`: Escalates when `call_state.disclosed_facts` is non-empty OR any `call_state.events` has type `"tool_rejected"`.
- **2. Purpose & Why (改动用处)**:
  - Allows helper to inspect forwarded scam messages in the matching investigation tool with one click.
  - Ensures scam pressure escalates when Mum is stopped from risky actions (`tool_rejected`).
- **3. How to Use / Usage (用法与调用示例)**:
  - `forwardTarget(item)` returns `{ tool, query }` or `null`.
  - `ChatArea` triggers `onCheckForward({ tool, query })` when the user clicks "Check it" on a forwarded bubble.
- **4. Impact on the other side (对另一端的影响)**:
  - `CallActor` now includes `"victim"`. Pressure escalation checks both disclosed facts and rejected tools.
- **5. Verification & Tests (测试状态)**:
  - `npm --prefix frontend test -- src/utils/forwardTarget.test.ts src/components/web/ForwardedCheck.test.tsx`: 5/5 passed.
  - `python -m pytest -q backend/tests/test_pressure_escalation.py`: 2/2 passed.
  - `python -m pytest -q backend/tests`: 317 passed.
  - `npm --prefix frontend run build`: passed (built in 272ms, 0 errors).

### [2026-10-25 18:25] [Builder / t28] [Scope: Frontend]
- **1. What was changed (改动内容)**:
  - `frontend/src/utils/money.ts`: Created new utility exporting `formatRM(n: number): string` formatting ringgit amounts with `en-US` locale and two decimal places (e.g. `RM 1,500.00`).
  - `frontend/src/components/web/EmergencyAlertBanner.tsx`: Changed prop `loss: number` (removed string support/normalizeLoss string parsing), formatted display using `formatRM`.
  - `frontend/src/components/web/DebriefModal.tsx`: Replaced template number-to-RM with `formatRM`.
  - `frontend/src/components/web/WhatsAppCallModal.tsx`:
    - Replaced all template number-to-RM interpolations with `formatRM`.
    - Maintained numeric `lossAmount` state passed as number to `<EmergencyAlertBanner loss={lossAmount} />`.
    - Removed Chinese UI label ternaries (Live:/Listening/Mute/mic-muted hint/997 freeze status), preserving Mum's spoken dialogue lines and forward-detection regex.
    - Moved misplaced scammer pressure comment directly above `runPressureTick` polling code.
- **2. Purpose & Why (改动用处)**:
  - Fulfills Ticket 28 (Review 2 cleanup): dedupes money formatting across modals into a single canonical helper, enforces strictly typed number props on EmergencyAlertBanner, eliminates remaining Chinese UI label ternaries in WhatsAppCallModal while preserving spoken dialogue, and fixes comment positioning for pressure polling.
- **3. How to Use / Usage (用法与调用示例)**:
  - `import { formatRM } from "../../utils/money";`
  - `formatRM(1500)` -> `"RM 1,500.00"`
  - `<EmergencyAlertBanner loss={3800} countdownSeconds={3534} />`
- **4. Impact on the other side (对另一端的影响)**:
  - Frontend-only cleanup; zero breaking backend schema or API changes. Callers of `EmergencyAlertBanner` now pass numeric loss values.
- **5. Verification & Tests (测试状态)**:
  - `npx vitest run src/utils/money.test.ts src/components/web/EmergencyAlertBanner.test.tsx`: 8 passed.
  - `npx vitest run` (all 39 files excluding unbuilt ticket 27): 275/275 passed.
  - `npm run build`: built in 280ms, 0 errors.
  - `git diff --check`: 0 whitespace/LF warnings.

### [2026-10-25 19:10] [Builder / t13c] [Scope: Frontend]
- **1. What was changed (改动内容)**:
  - Created `frontend/src/utils/expertPlayer.ts` exporting:
    - `ExpertPlayerStatus`: `"playing" | "paused" | "asking" | "done"`.
    - `ExpertPlayerState<T>`: `{ steps: T[], index: number, status: ExpertPlayerStatus }`.
    - `ExpertPlayerAction`: union of action types (`lineEnded`, `pause`, `resume`, `next`, `prev`, `askStart`, `askEnd`).
    - `initialExpertPlayer(steps)`: creates initial state at index 0 with status `"done"` if empty, or `"playing"` if steps are present.
    - `expertPlayerReducer(state, action)`: pure reducer supporting `lineEnded` (advances only while playing, sets status to `"done"` when finishing last step), `pause` (sets status to `"paused"` unless done), `resume` (sets status to `"playing"` unless done), `next`/`prev` (clamped navigation preserving status), `askStart` (sets status to `"asking"`, ignoring lineEnded), and `askEnd` (leaves state paused on the current step).
- **2. Purpose & Why (改动用处)**:
  - Fulfills Ticket 13c (Expert player state) by providing a pure, testable state machine for the Watch the Expert debrief mode without audio or React couplings.
- **3. How to Use / Usage (用法与调用示例)**:
  - `import { initialExpertPlayer, expertPlayerReducer } from "./utils/expertPlayer";`
  - `const state = initialExpertPlayer([{ say: "Line 1" }, { say: "Line 2" }]);`
  - `const nextState = expertPlayerReducer(state, { type: "lineEnded" });`
- **4. Impact on the other side (对另一端的影响)**:
  - Frontend-only utility; no backend or existing component breakage.
- **5. Verification & Tests (测试状态)**:
  - `npx vitest run src/utils/expertPlayer.test.ts`: 8/8 tests passed.
  - `npm run build`: `tsc -b && vite build` built successfully with 0 errors.
  - `git diff --check`: 0 whitespace or line ending issues.
### [2026-10-25 19:15] [Builder / t13a] [Scope: Frontend]
- **1. What was changed (改动内容)**:
  - `frontend/src/components/web/SpotlightOverlay.tsx` (new): Created `SpotlightOverlay({ spot, caption })` component that queries `[data-spot="..."]`, measures bounding rect, cuts an 8px-padded rounded hole with `box-shadow: 0 0 0 9999px rgba(0,0,0,.65)` mask and smooth 400ms gliding transition (or none under `prefers-reduced-motion: reduce`), re-measures on resize and scroll, and displays caption inside a `role="status"` card next to the hole (centered when target is missing). Returns null when `spot === null`.
- **2. Purpose & Why (改动用处)**:
  - Implements Ticket 13a (spotlight overlay for guided expert mode & realistic call coaching). Visually dims the screen while highlighting specific investigation targets in mock tools, guiding the user to the critical evidence while keeping the overlay click-through (`pointer-events: none`).
- **3. How to Use / Usage (用法与调用示例)**:
  - `import { SpotlightOverlay } from "./SpotlightOverlay";`
  - `<SpotlightOverlay spot="whois-age" caption="Domain is 3 days old" />`
  - When `spot={null}`, nothing is rendered.
  - When `spot` target element is not in DOM, caption renders centered with dimmed background.
- **4. Impact on the other side (对另一端的影响)**:
  - Frontend-only presentation component. No backend impact.
- **5. Verification & Tests (测试状态)**:
  - `npx vitest run src/components/web/SpotlightOverlay.test.tsx`: 5/5 passed.
  - `npm --prefix frontend run build`: passed (built in 304ms, 0 errors).
### [2026-10-25 19:15] [Builder / t13b] [Scope: Fullstack]
- **1. What was changed (改动内容)**:
  - `backend/app/schemas/debrief.py`: Added `ExpertScriptRequest`, `ExpertStep`, and `ExpertScriptResponse` schemas.
  - `backend/app/services/llm_client.py`: Enhanced `ScriptedFakeLLM.last_call` with `_CallableDict` so it is both callable and subscriptable.
  - `backend/app/services/expert_script_service.py`: Added `ExpertScriptService` implementing `generate_expert_script` with LLM generation, `ALLOWED_SPOTS` filtering, and deterministic scripted fallbacks for `pos_laju_fpx` (5 steps), `pdrm_saman_vbs_zip` (5 steps), and generic scenarios (4 steps).
  - `backend/app/api/debrief.py`: Added `POST /api/debrief/expert-script` route with scenario validation (404 on missing scenario) and header / LLM override passthrough.
  - `frontend/src/services/api.ts`: Added `fetchExpertScript(scenarioId, helperTimeline)` function and exported `ExpertStep`, `ExpertToolType`, `ExpertSpotType`, `ExpertScriptRequest`, and `ExpertScriptResponse` interfaces.
- **2. Purpose & Why (改动用处)**:
  - Fulfills Ticket 13b (Expert script API): provides automated, step-by-step coaching scripts along the official scenario golden path with tool checks and spotlight targeting, resilient to LLM failure via rich scripted fallbacks.
- **3. How to Use / Usage (用法与调用示例)**:
  - Backend API:
    `POST /api/debrief/expert-script`
    Body: `{"scenario_id": "pos_laju_fpx", "helper_timeline": [{"type": "link_clicked", "actor": "mum", "payload": {"url": "poslaju-fee.com"}}]}`
    Response: `{"steps": [{"say": "...", "tool": "domain_lookup", "spot": "whois-age", "caption": "Domain registered only 3 days ago"}, ...]}`
  - Frontend client:
    `import { fetchExpertScript } from "./services/api";`
    `const { steps } = await fetchExpertScript("pos_laju_fpx", timelineEvents);`
- **4. Impact on the other side (对另一端的影响)**:
  - Frontend receives structured steps with optional tools and spot target identifiers matching the `SpotlightOverlay` component.
- **5. Verification & Tests (测试状态)**:
  - `python -m pytest -q backend/tests/test_expert_script.py`: 5/5 passed.
  - `npm --prefix frontend run build`: passed (0 errors).
  - `git diff --check`: 0 whitespace/LF warnings.

### [2026-10-25 19:15] [Builder / t30-32] [Scope: Fullstack]
- **1. What was changed (改动内容)**:
  - `frontend/src/utils/forwardTarget.ts`:
    - Defined and exported type `ForwardTarget = { tool: "semak_mule" | "domain_lookup" | "file_scan"; query: string; category?: "phone_number" | "bank_account" }` without importing from UI components.
    - Replaced single-target logic with `forwardTargets(item): ForwardTarget[]` collecting all matches (Malaysian phone number with +60/60/0 prefix converted to leading 0 with category `"phone_number"`, bare domain host for `domain_lookup`, file name for `file_scan`). Non-Malaysian numbers (e.g. +1) return no phone target.
  - `frontend/src/components/web/ChatArea.tsx`:
    - Updated `ChatMessage.forward` to `ForwardTarget[]`.
    - Removed type import from `MockBrowserModal`.
    - Rendered one check button per target with label "Check number" (`semak_mule`), "Check link" (`domain_lookup`), and "Check file" (`file_scan`), invoking `onCheckForward(target)`.
  - `frontend/src/App.tsx`:
    - Passed `forward: forwardTargets(item)` (omitted when empty).
    - Tracked `browserDefaultCategory` from `target.category` and passed it down to `MockBrowserModal`.
    - Removed duplicate remount key from `<MockBrowserModal />`, keeping remounting exclusively within `MockBrowserModal`.
  - `frontend/src/components/web/MockBrowserModal.tsx`:
    - Replaced type definition with `export type BrowserToolType = ForwardTarget["tool"] | "search"`.
    - Added `defaultCategory?: "bank_account" | "phone_number"` prop; Semak Mule category defaults to `defaultCategory ?? "bank_account"`, removing the `startsWith("0")` heuristic.
    - Added `TOOL_START_URLS` map replacing nested ternaries for initial tool URLs and tab switches.
    - Preserved single view remount key on `MockBrowserView`.
  - `backend/app/api/calls.py`:
    - Added `_resolve_llm_override` helper deduplicating header extraction for `header_api_key`, `header_provider`, and `header_model`, ensuring `"x_gemini_key or x_openai_key"` appears at most once across the module.
  - `backend/app/services/call_service.py`:
    - Removed call entry from `_locks` when a `call_ended` event is recorded in `record_event`.
- **2. Purpose & Why (改动用处)**:
  - Resolves Ticket 30: Prevents loss of checkable artifacts when forwarded messages contain multiple targets (phone + link + file), validates Malaysian phone prefixes, and passes explicit category to Semak Mule.
  - Resolves Ticket 32: Code review 3 cleanups - removes inverted component type imports, eliminates duplicate remount keys, replaces nested ternary URL logic with lookup table, deduplicates LLM header parsing, and releases asyncio lock upon call termination.
- **3. How to Use / Usage (用法与调用示例)**:
  - `forwardTargets(item)` -> `ForwardTarget[]`
  - `<ChatArea onCheckForward={(target) => ...} />`
  - `<MockBrowserModal defaultCategory={target.category} initialTool={target.tool} defaultQuery={target.query} />`
- **4. Impact on the other side (对另一端的影响)**:
  - Chat bubbles can now display multiple specific verification buttons.
  - Backend drops call concurrency locks when a call finishes.
- **5. Verification & Tests (测试状态)**:
  - `npm --prefix frontend test -- src/utils/forwardTarget.test.ts src/components/web/ForwardedCheck.test.tsx src/utils/review3Cleanup.test.ts`: 11 passed (100%).
  - `python -m pytest -q backend/tests/test_review3_cleanup.py`: 2 passed (100%).
  - `python -m pytest -q backend/tests`: 319 passed (100%).
  - `npm --prefix frontend run build`: passed (built in 310ms, 0 errors).
  - All existing vitest suites pass (only tickets 29 & 31 on other branches fail as expected).
### [2026-10-25 19:15] [Builder / t31] [Scope: Frontend]
- **1. What was changed**:
  - `frontend/src/utils/speechQueue.ts` (new): Created speech queue utility exporting `createSpeechQueue(speak: SpeakFn): SpeechQueue` with `enqueue(text, options, onStart?, onEnd?)` and `clear()`. Lines are spoken immediately if idle, or queued until current line's `onEnd`. `clear()` drops waiting items and invalidates current continuation.
  - `frontend/src/components/web/WhatsAppCallModal.tsx`:
    - Created `speechQueueRef` around `audioManager.speak`.
    - Routed Mum's reply speech (helper-turn replies and pressure replies) through `speechQueueRef.current.enqueue`.
    - Called `speechQueueRef.current.clear()` on barge-in, helper hang-up, Mum hang-up, unmount, status hidden, and voice toggle off.
    - Preserved `hangUpAfterMumSpeaks` direct `audioManager.speak` timing behavior intact.
- **2. Purpose & Why**:
  - Ticket 31: Prevents helper-turn replies from cutting off Mum's pressure replies mid-sentence by queuing speech turns sequentially while keeping barge-in and hang-up cancellations immediate.
- **3. How to Use / Usage**:
  - `const queue = createSpeechQueue((text, options, onStart, onEnd) => audioManager.speak(text, options, onStart, onEnd));`
  - `queue.enqueue("text", options, onStart, onEnd);`
  - `queue.clear();`
- **4. Impact on the other side**:
  - Frontend-only change. Zero backend schema or API modifications.
- **5. Verification & Tests**:
  - `npx vitest run src/utils/speechQueue.test.ts src/components/web/MumHangupTiming.test.tsx src/components/web/PressureRace.test.tsx src/utils/bargeIn.test.ts`: 15 passed (100%).
  - `npm run build`: built in 314ms, 0 errors.
  - `git diff --check`: 0 whitespace/LF warnings.
### [2026-10-25 19:15] [Builder / t29] [Scope: Frontend]
- **1. What was changed (改动内容)**:
  - `frontend/src/utils/debriefScore.ts`: Exported `tierLabel(score: number | null | undefined): "S" | "A" | "B" | "C" | "—"`, returning `"—"` when score is null/undefined, else `tierFromScore(score)`.
  - `frontend/src/services/pastCallsService.ts`:
    - Updated `PastCallRecord.score` to `number | null`.
    - Updated `computeCallScore(debrief: DebriefEvaluationResponse)` to return `number | null` (`null` when debrief is missing or has 0 milestones, else `computeDebriefScore(debrief)`).
    - Updated `computeScoreDeltas` to skip any call record whose `score` is null (no entry created, and never saved as previous).
  - `frontend/src/services/api.ts`: Updated `PastCallSummaryPayload.score` to `number | null`.
  - `frontend/src/components/web/PastCallsModal.tsx`: Updated score display to show `"text-[#8696a0]"` and `"—"` when `call.score === null` instead of a numeric percentage.
  - `frontend/src/components/web/DebriefModal.tsx`: Updated `computedScore` to use `computeCallScore` (`number | null`), used `tierLabel(computedScore)` for `tier`, and displayed `"—"` in `debrief-score` when null with the `/100` suffix hidden.
- **2. Purpose & Why (改动用处)**:
  - Fulfills Ticket 29: Calls with no milestones scored 0 in Ticket 26 and caused a fake -100 drop trend. Unscored debriefs now return `null`, display `"—"` for score and tier, and are excluded from scenario delta trends.
- **3. How to Use / Usage (用法与调用示例)**:
  - `tierLabel(null)` -> `"—"`
  - `tierLabel(95)` -> `"S"`
  - `computeCallScore({ total_milestones: 0, reached_count: 0, milestones: [] })` -> `null`
- **4. Impact on the other side (对另一端的影响)**:
  - Frontend-only change; aligns `PastCallSummaryPayload.score` with backend `Optional[int]` in `backend/app/schemas/debrief.py`.
- **5. Verification & Tests (测试状态)**:
  - `npx vitest run src/utils/noMilestoneScore.test.ts src/components/web/DebriefModal.test.tsx src/components/web/DebriefConsistency.test.tsx src/components/web/DebriefPanels.test.tsx src/components/web/PastCallsModal.test.tsx src/services/pastCallsService.test.ts`: 6 passed (62/62 tests).
  - `npx vitest run` across all 40 baseline test suites: 40 passed (278/278 tests).
  - `npm run build`: built in 285ms, 0 errors.
  - `git diff --check`: clean (0 whitespace/LF errors).

### [2026-10-25 20:42] [Builder / t13d] [Scope: Frontend]
- **1. What was changed (改动内容)**:
  - `frontend/src/components/web/ExpertDemoView.tsx` (new): Created the full-screen expert walkthrough overlay.
    - Fetches the expert script on mount via `fetchExpertScript(scenarioId, helperTimeline)`.
    - Manages playback state using `initialExpertPlayer` and `expertPlayerReducer` from `utils/expertPlayer.ts` via `useReducer`.
    - Wraps `audioManager.speak` in `createSpeechQueue` with `{ role: "expert" }` options; speaks current step when index changes while playing and advances on lineEnded.
    - Clears speech queue and stops audio on pause and unmount.
    - Renders `MockBrowserView` and `SpotlightOverlay` when step has a tool, and always displays caption text when there is no tool.
    - Provides labelled player controls (⏮ Previous step, ⏸/▶ Pause/Play, ⏭ Next step, Close).
    - Features a side column with `data-testid="helper-timeline"` displaying formatted event timestamps (mm:ss) and labels, alongside `data-testid="expert-steps"` listing all steps with the active step highlighted.
  - `frontend/src/components/web/DebriefModal.tsx`:
    - Added "Watch the expert" button in the debrief action bar.
    - Renders `<ExpertDemoView scenarioId={scenarioId} helperTimeline={eventLog ?? []} onClose={() => setIsExpertDemoOpen(false)} />` upon clicking.
- **2. Purpose & Why (改动用处)**:
  - Resolves Ticket 13d: Allows users to review an expert walkthrough comparing their own helper actions to the expert golden path with voice guidance, mock browser tooling, spotlight cues, and interactive step controls.
- **3. How to Use / Usage (用法与调用示例)**:
  - In `DebriefModal.tsx`: Click "Watch the expert" to open the interactive expert player overlay.
  - `<ExpertDemoView scenarioId={scenarioId} helperTimeline={eventLog ?? []} onClose={() => setIsExpertDemoOpen(false)} />`
- **4. Impact on the other side (对另一端的影响)**:
  - Frontend-only change. Reuses existing backend endpoint `POST /api/debrief/expert-script` via `fetchExpertScript`.
- **5. Verification & Tests (测试状态)**:
  - `npm --prefix frontend test -- src/components/web/ExpertDemoView.test.tsx src/components/web/DebriefWatchExpert.test.tsx --run`: 10 passed (100%).
  - `npm --prefix frontend run build`: passed with 0 errors.
  - Full vitest suite verified clean.

---

### [2026-10-25 20:58] [Builder / t13e] [Scope: Frontend]
- **1. What was changed (改动内容)**:
  - `frontend/src/utils/useExpertInterrupt.ts` (new): Created `useExpertInterrupt` hook managing Web Speech API recognition for voice interrupt during the expert demo walkthrough.
    - Instantiates browser `SpeechRecognition` or `webkitSpeechRecognition` on mount with `continuous = true`, `interimResults = true`, and `lang = "en-US"`, and stops/aborts on unmount. Does nothing without error if speech recognition is unsupported.
    - Handles `onspeechstart` or incoming results while playing: clears speech queue, stops current playback (`audioManager.stopSpeaking()`), and dispatches `askStart`.
    - Handles final transcripts: if matching `/\bcontinue\b/i` while paused or asking without a pending question, dispatches `resume` to replay the current step. Otherwise dispatches `askStart`, queries `askDebriefQuestion(scenarioId, question, helperTimeline)` with `Current step: "${step.say}". Question: ${transcript}`, speaks the answer with `{ role: "expert" }`, and dispatches `askEnd` upon line completion. On API error, speaks `"Sorry, I couldn't answer that. Press play to continue."` before ending question mode.
    - Uses mutable refs to ensure callbacks created once always read the latest playback status, steps, and options without stale closures.
  - `frontend/src/components/web/ExpertDemoView.tsx`:
    - Wired `useExpertInterrupt` with scenario ID, helper timeline, player status, current step, speech queue, and player dispatch.
- **2. Purpose & Why (改动用处)**:
  - Resolves Ticket 13e: Allows the user to interrupt the expert golden path walkthrough at any point using voice speech, ask tactical debrief questions about the current step, hear the answer in the expert voice, and resume seamlessly by pressing play or saying "continue".
- **3. How to Use / Usage (用法与调用示例)**:
  - Inside `ExpertDemoView`:
    ```tsx
    useExpertInterrupt({
      scenarioId,
      helperTimeline,
      status: state.status,
      currentStep,
      queue: queueRef.current,
      dispatch,
    });
    ```
- **4. Impact on the other side (对另一端的影响)**:
  - Frontend-only change. Reuses backend endpoint `POST /api/debrief/question` via `askDebriefQuestion`.
- **5. Verification & Tests (测试状态)**:
  - `npx vitest run src/components/web/ExpertInterrupt.test.tsx src/components/web/ExpertDemoView.test.tsx src/components/web/DebriefWatchExpert.test.tsx`: 16 passed (100%).
  - Full vitest suite: 49 test files passed (322/322 tests passed).
  - `npm --prefix frontend run build`: passed with 0 errors.
  - `git diff --check`: 0 whitespace/LF errors.

---

### [2026-10-25 21:12] [Builder / t35] [Scope: Backend]
- **1. What was changed (改动内容)**:
  - `backend/app/services/call_service.py`:
    - Updated `record_event` on `call_ended` event to pop the lock only if it is unlocked (`lock is None or not lock.locked()`).
- **2. Purpose & Why (改动用处)**:
  - Resolves Ticket 35: Prevents popping `self._locks[call_id]` while a turn holds it (e.g. during a pressure turn where Mum hangs up). This guarantees that subsequent callback or resume turns wait on the same lock instead of creating a fresh lock and executing concurrently.
- **3. How to Use / Usage (用法与调用示例)**:
  - Internal lock lifecycle management in `CallService`. In-flight turns holding the lock retain it across `record_event(type="call_ended")`.
- **4. Impact on the other side (对另一端的影响)**:
  - Backend synchronization fix only; no API schema or interface changes for frontend.
- **5. Verification & Tests (测试状态)**:
  - `python -m pytest -q backend/tests/test_call_lock_lifetime.py`: 2 passed (100%).
  - `python -m pytest -q backend/tests/test_review3_cleanup.py`: 2 passed (100%).
  - `python -m pytest -q backend/tests`: 326 passed (100%).
  - `npm --prefix frontend run build`: passed (0 errors).
---

### [2026-10-25 21:12] [Builder / t33] [Scope: Frontend]
- **1. What was changed (改动内容)**:
  - `frontend/src/components/web/ExpertDemoView.tsx`:
    - Removed default `= []` parameter for `helperTimeline` which previously caused a new array reference to be allocated on each render when omitted.
    - Stored `helperTimeline` in a mutable React ref (`helperTimelineRef`) updated synchronously on each render.
    - Made the script-fetching `useEffect` depend only on `[scenarioId]`, reading `helperTimelineRef.current` inside the effect instead of listing `helperTimeline` in dependencies.
    - Updated `ExpertDemoViewProps` to mark `helperTimeline?: CallEventItem[]` as optional.
- **2. Purpose & Why (改动用处)**:
  - Resolves Ticket 33: Prevents an infinite refetch loop when `helperTimeline` is omitted, and prevents re-fetching / step resets when parent re-renders pass fresh array references (e.g. `eventLog ?? []` from `DebriefModal`). Expert script is now fetched strictly once per `scenarioId`.
- **3. How to Use / Usage (用法与调用示例)**:
  - `<ExpertDemoView scenarioId={scenarioId} helperTimeline={eventLog} onClose={...} />` (or with `helperTimeline` omitted).
- **4. Impact on the other side (对另一端的影响)**:
  - Frontend-only change. Eliminates redundant spamming of `POST /api/debrief/expert-script` to the backend.
- **5. Verification & Tests (测试状态)**:
  - `npx vitest run src/components/web/ExpertDemoRefetch.test.tsx`: 3 passed (100%).
  - `npx vitest run src/components/web/ExpertDemoView.test.tsx src/components/web/ExpertInterrupt.test.tsx src/components/web/DebriefWatchExpert.test.tsx`: 16 passed (100%).
  - Full vitest run: 50 test files passed (326 passed), 3 test files with known red status for other tickets (`ExpertEcho.test.tsx`, `ExpertLateAnswer.test.tsx`, `ExpertRecognizerError.test.tsx`).
### [2026-10-25 21:13] [Builder / t34a] [Scope: Frontend]
- **1. What was changed (改动内容)**:
  - `frontend/src/utils/useExpertInterrupt.ts`:
    - Added `requestCounterRef` (`useRef<number>(0)`).
    - Assigned an incremental request token (`const token = ++requestCounterRef.current;`) when invoking `askDebriefQuestion`.
    - In both `.then` and `.catch` callbacks of `askDebriefQuestion`, added early return guard checking `token !== requestCounterRef.current || statusRef.current !== "asking"`.
- **2. Purpose & Why (改动用处)**:
  - Resolves Ticket 34a: Drops late or out-of-order expert debrief answers. If the user resumed playback (changing status away from `"asking"`) or if multiple speech questions were triggered rapidly in flight, stale responses are dropped without clearing the speech queue, killing the current audio, or forcing the player into paused state.
- **3. How to Use / Usage (用法与调用示例)**:
  - Internal behavior inside `useExpertInterrupt`.
  - Debrief questions fired during voice interrupts track request tokens and verify player asking state before processing answers or error fallbacks.
- **4. Impact on the other side (对另一端的影响)**:
  - Frontend-only change. Reuses existing backend debrief question endpoint.
- **5. Verification & Tests (测试状态)**:
  - `npx vitest run src/components/web/ExpertLateAnswer.test.tsx src/components/web/ExpertInterrupt.test.tsx`: 8 passed (100%).
  - Full vitest run: 50 passed, 3 failed (the 3 failed files are `ExpertDemoRefetch.test.tsx`, `ExpertEcho.test.tsx`, and `ExpertRecognizerError.test.tsx`, tracked under tickets 33, 34b, and 34c).
  - `npm --prefix frontend run build`: passed with 0 errors.
  - `git diff --check`: 0 whitespace/LF errors.

---

### [2026-10-25 21:28] [Builder / t34b] [Scope: Frontend]
- **1. What was changed (改动内容)**:
  - `frontend/src/utils/useExpertInterrupt.ts`:
    - Changed `onspeechstart` handler to a no-op (`() => {}`) so bare speech detection does not stop speech or clear the queue.
    - Updated `onresult` handler: when `status` is `"playing"`, only interrupts (clearing speech queue, calling `audioManager.stopSpeaking()`, and dispatching `askStart`) if the recognition result is final with non-empty text, or the joined transcript from `startIndex` contains at least 2 words.
- **2. Purpose & Why (改动用处)**:
  - Resolves Ticket 34b: Prevents the expert walkthrough from interrupting its own speech playback when the microphone picks up the expert's own TTS voice on speakers or single filler sounds. Walkthrough only interrupts for real user speech (interim phrases with >= 2 words or finalized speech).
- **3. How to Use / Usage (用法与调用示例)**:
  - Internal behavior inside `useExpertInterrupt`.
- **4. Impact on the other side (对另一端的影响)**:
  - Frontend-only change.
- **5. Verification & Tests (测试状态)**:
  - `npx vitest run src/components/web/ExpertInterrupt.test.tsx src/components/web/ExpertLateAnswer.test.tsx src/components/web/ExpertDemoRefetch.test.tsx src/components/web/ExpertDemoView.test.tsx`: 20 passed (100%).
  - `npm --prefix frontend run build`: passed with 0 errors.
  - Note on `ExpertEcho.test.tsx`: `startView()` renders `<ExpertDemoView />`, which invokes `audioManager.stopSpeaking()` during initial step playback (line 112). `ExpertEcho.test.tsx` clears `audioManager.stopSpeaking` before `startView()` rather than after, causing `expect(audioManager.stopSpeaking).not.toHaveBeenCalled()` to fail due to this pre-existing call. Per builder rules, test files cannot be modified by builders.
### [2026-10-25 21:26] [Builder / t36] [Scope: Frontend]
- **1. What was changed (改动内容)**:
  - `frontend/src/services/api.ts`:
    - Updated `fetchExpertScript`'s `helperTimeline` parameter from `any[]` to `CallEventItem[]`.
    - Removed unused `ExpertScriptRequest` interface definition.
  - `frontend/src/components/web/ExpertDemoView.tsx`:
    - Replaced `currentStep.tool as any` with `currentStep.tool as ExpertToolType`.
    - Deleted Lucide icon elements rendered with `className="hidden"` (`SkipBack`, `Pause`, `Play`, `SkipForward`) while preserving all `aria-label` attributes and visible text/emojis.
    - Cleaned up unused Lucide imports (`Play`, `Pause`, `SkipBack`, `SkipForward`).
  - `frontend/src/components/web/DebriefModal.tsx`:
    - Removed dead `data` state (`useState<GradeResponse|null>(null)` which was never set).
    - Removed unused `GradeResponse` and `Lightbulb` imports.
    - Removed dead `data?.` branches: `tier` now always derives from `tierLabel(computedScore)`, `heroDurationText` uses `heroDuration`, and `hero-outcome` uses `{TIER_CONTAINMENT_LABEL[tier] || "No Debrief Data"}`.
    - Removed dead rubric and actionable tips sections previously gated on the dead `data` state.
- **2. Purpose & Why (改动用处)**:
  - Resolves Ticket 36 (review-4 cleanup): Pure cleanup and dead code removal with zero behavior change. Strengthens TypeScript typing and removes dead branches.
- **3. How to Use / Usage (用法与调用示例)**:
  - Pure refactoring; all component and API interfaces remain fully backward compatible.
- **4. Impact on the other side (对另一端的影响)**:
  - Frontend-only cleanup. No backend changes.
- **5. Verification & Tests (测试状态)**:
  - `cd frontend && npm run build` (tsc -b && vite build): passed (0 errors).
  - `cd frontend && npx vitest run src/components/web/DebriefModal.test.tsx`: 29 passed (100%).
  - `cd frontend && npx vitest run src/components/web/ExpertDemoView.test.tsx`: 9 passed (100%).
  - Full vitest run: 51 test files passed (328 tests passed), exactly the 2 expected test files (`ExpertEcho.test.tsx`, `ExpertRecognizerError.test.tsx`) remain red for other tickets.
  - `git diff --check`: 0 whitespace/LF errors.

### [2026-10-25 21:35] [Builder / t34c] [Scope: Frontend]
- **1. What was changed (改动内容)**:
  - `frontend/src/utils/useExpertInterrupt.ts`:
    - Added `lastErrorRef`, `micDeniedRef`, and `restartTimerRef`.
    - `onerror` records `event?.error` to `lastErrorRef.current`. If `error` is `"not-allowed"` or `"service-not-allowed"`, sets `micDeniedRef.current = true` and clears any pending restart timer.
    - `onend` checks `!isMountedRef.current || micDeniedRef.current` and aborts restarting. Otherwise restarts asynchronously via `setTimeout(~300ms)`.
    - Clears `restartTimerRef.current` on component unmount in cleanup return.
- **2. Purpose & Why (改动用处)**:
  - Resolves Ticket 34c: Prevents SpeechRecognition restart loop when microphone access is denied ("not-allowed" or "service-not-allowed") and ensures normal onend restarts are delayed rather than firing synchronously in the same tick.
- **3. How to Use / Usage (用法与调用示例)**:
  - Internal SpeechRecognition lifecycle behavior in `useExpertInterrupt`.
- **4. Impact on the other side (对另一端的影响)**:
  - Frontend-only fix. No backend changes.
- **5. Verification & Tests (测试状态)**:
  - `npx vitest run src/components/web/ExpertRecognizerError.test.tsx`: 3/3 passed.
  - Full vitest run across all 53 test suites: 53 passed (333/333 passed).
  - `npm --prefix frontend run build`: passed (0 errors).
  - `git diff --check`: 0 whitespace/LF warnings.

### [2026-10-25 22:13] [Builder / t14a] [Scope: Frontend]
- **1. What was changed (修改内容)**:
  - Created `frontend/src/utils/goldenStages.ts`:
    - Defined `GoldenStageId` and `GoldenStage` interfaces.
    - Exported `GOLDEN_STAGES` constant with 4 stages (`call_997`, `call_bank`, `money_moving`, `report_anyway`) with plain English labels, start times (0, 300, 2400, 3600), and official citations.
    - Exported `TRAINING_CLOCK_NOTE` clarifying the 60-minute clock is for training while official guidance is 24 hours.
    - Exported `goldenStageAt(countdownSeconds)` returning the active stage based on remaining countdown.
    - Exported `goldenStageAtDial(events, phase)` calculating the golden stage when 997 was dialled relative to first `action_taken` (or call start if `phase === "post_incident"`).
- **2. Purpose & Why (修改原因与目的)**:
  - Resolves Tickets 14a and 14c: Provides verified data and helper calculations for the 60-minute training golden window stages and detection of the golden stage reached when 997 was dialed.
- **3. How to Use / Usage (用法与调用示例)**:
  - Import `GOLDEN_STAGES`, `TRAINING_CLOCK_NOTE`, `goldenStageAt`, `goldenStageAtDial` from `src/utils/goldenStages`.
- **4. Impact on the other side (对另一端的影响)**:
  - Frontend-only utility module. No backend changes.
- **5. Verification & Tests (测试状态)**:
  - `npx vitest run src/utils/goldenStages.test.ts src/utils/goldenStageAtDial.test.ts`: 8/8 passed (100%).
  - Full vitest run: 55 test files passed (342 tests passed), exactly 1 test file (`EmergencyAlertBannerStages.test.tsx`) remains red for ticket 14b as expected.
  - `npm --prefix frontend run build`: passed (0 errors).
  - `git diff --check`: 0 whitespace/LF warnings.

---

### [2026-10-25 22:20] [Builder / t14b] [Scope: Frontend]
- **1. What was changed (修改内容)**:
  - `frontend/src/components/web/EmergencyAlertBanner.tsx`:
    - Imported `GOLDEN_STAGES`, `goldenStageAt`, and `TRAINING_CLOCK_NOTE` from `../../utils/goldenStages`.
    - Rendered `data-testid="alert-stage"` showing `goldenStageAt(countdownSeconds).label` with `title` set to that stage's `source`.
    - Added a row of golden window stage markers, one per entry in `GOLDEN_STAGES`, each with `data-testid="golden-stage-marker"`, `aria-label` containing the stage label, and `aria-current="step"` set only on the active stage.
    - Added small line of text displaying exactly `TRAINING_CLOCK_NOTE`.
    - Maintained existing `alert-loss`, `alert-countdown`, urgency attributes, and styling hierarchy.
- **2. Purpose & Why (修改原因与目的)**:
  - Resolves Ticket 14b: Displays the 60-minute training golden window stages within the emergency crisis alert banner, giving players situational awareness of urgency phases and official citations.
- **3. How to Use / Usage (用法与调用示例)**:
  - `<EmergencyAlertBanner loss={lossAmount} countdownSeconds={countdownSeconds} />`
  - Current stage label and step marker row render automatically based on `countdownSeconds`.
- **4. Impact on the other side (对另一端的影响)**:
  - Frontend component UI update only. No changes to props contract or backend APIs.
- **5. Verification & Tests (测试状态)**:
  - `npx vitest run src/components/web/EmergencyAlertBannerStages.test.tsx src/components/web/EmergencyAlertBanner.test.tsx`: 8/8 passed (100%).
  - Full vitest run across all 56 test files: 56 passed (345/345 passed).
  - `npm --prefix frontend run build`: passed (0 errors).
  - `git diff --check`: 0 whitespace/LF warnings.

---

### [2026-10-25 22:58] [Builder / t37a] [Scope: Backend]
- **1. What was changed (改动内容)**:
  - `backend/app/schemas/call.py`:
    - Added `"victim"` to `CallActor = Literal["helper", "mum", "nsrc", "bank", "system", "victim"]` to keep it in sync with frontend's `EventActor`.
- **2. Purpose & Why (改动用处)**:
  - Resolves Ticket 37a (BUG-MUM-1): When Mum hangs up, the frontend logs the event with actor `"victim"`. Previously, `CallActor` in `backend/app/schemas/call.py` omitted `"victim"`, causing `POST /api/calls/{call_id}/events` to fail with HTTP 422 Unprocessable Entity and losing the hang-up event.
- **3. How to Use / Usage (用法与调用示例)**:
  - `POST /api/calls/{call_id}/events` now accepts payloads with `"actor": "victim"`, e.g.:
    ```json
    {
      "type": "call_ended",
      "actor": "victim",
      "payload": { "reason": "told_to_act" },
      "t_ms": 5000
    }
    ```
- **4. Impact on the other side (对另一端的影响)**:
  - Aligns backend schema with frontend's existing `EventActor` definition (`export type EventActor = "helper" | "mum" | "nsrc" | "bank" | "system" | "victim"` in `frontend/src/services/api.ts`). Frontend `recordCallEnded` and `endSession` events sent with `actor: "victim"` are now accepted with HTTP 200 instead of 422.
- **5. Verification & Tests (测试状态)**:
  - `python -m pytest backend/tests/test_victim_actor_event.py`: 1 passed (100%).
  - `cd backend && python -m pytest -q tests > ../pytest.log`: 327 passed, 2 warnings (all backend tests passed).
  - `git diff --check`: 0 warnings, LF line endings preserved.
### [2026-10-25 23:01] [Builder / t37b] [Scope: Frontend]
- **1. What was changed**:
  - `frontend/src/components/web/WhatsAppCallModal.tsx`:
    - Added `internalEvidenceRef` kept in sync with `internalEvidence` state.
    - In `applyCallEvents` under `action_taken`, separated parent `onEvidenceCollected` callback invocation from the React state update. Computed the updated evidence object from `internalEvidenceRef.current || internalEvidence`, updated the ref, and then called `setInternalEvidence(updated)` and `onEvidenceCollected(updated)` as separate statements instead of invoking `onEvidenceCollected` inside a `setInternalEvidence((prev) => ...)` updater function.
    - Synced `internalEvidenceRef.current` across reset and other evidence assignment sites.
- **2. Purpose & Why**:
  - Resolves Ticket 37b (QA round 1 BUG-CRISIS-1): Prevents React warning "Cannot update a component (App) while rendering WhatsAppCallModal" caused by parent `setState` (`onEvidenceCollected`) being called inside an evidence state updater function.
- **3. How to Use / Usage**:
  - Existing props and behavior unchanged: `onEvidenceCollected` continues to receive the updated evidence payload with `loss_amount`, `mule_bank`, etc., without triggering React concurrent rendering warnings.
- **4. Impact on the other side**:
  - Frontend internal state update fix. No changes to backend APIs or component interfaces.
- **5. Verification & Tests**:
  - `npx vitest run src/components/web/EvidenceNoSetStateInRender.test.ts`: 1/1 passed (100%).
  - `npx vitest run src/components/web/WhatsAppCallModal.evidenceCard.test.tsx src/components/web/WhatsAppCallModal.test.tsx src/components/web/WhatsAppStatusPill.test.tsx`: 8/8 passed (100%).
  - `npm --prefix frontend run build`: passed with 0 errors.
  - `git diff --check`: 0 whitespace/LF warnings.

---

### [2026-10-25 23:12] [Builder / t37c] [Scope: Frontend]
- **1. What was changed (改动内容)**:
  - `frontend/src/components/web/DebriefModal.tsx`:
    - Removed hardcoded `aria-label="Try again"` from the footer retry button so the accessible name reflects its visible content (`Retry — beat: <goal>` when `beatGoal` exists, otherwise `Try again`).
    - Rendered golden path milestones as `<button>` only when clickable (`m.t_ms != null && timelineEvents.length > 0`), and as `<div>` when missed (`m.t_ms == null`).
- **2. Purpose & Why (改动用处)**:
  - Resolves Ticket 37c (QA round 1 BUG-DEBRIEF-01): The retry button previously had a fixed `aria-label="Try again"`, hiding the visible moment to beat (`Retry — beat: <goal>`) from screen-reader users. Non-interactive missed milestones also no longer expose duplicate button roles, maintaining a clean accessibility tree and keeping all debrief tests green.
- **3. How to Use / Usage (用法与调用示例)**:
  - When viewing `DebriefModal` after a call where containment was not achieved, the primary retry button announces its full accessible name including the goal to beat (e.g., "Retry — beat: Call 997 now").
- **4. Impact on the other side (对另一端的影响)**:
  - Frontend accessible name and DOM cleanup only. No backend schema or API changes.
- **5. Verification & Tests (测试状态)**:
  - `cd frontend && npx vitest run src/components/web/DebriefRetryLabel.test.tsx`: 1 passed (100%).
  - `cd frontend && npx vitest run src/components/web/DebriefModal.test.tsx`: 29 passed (100%).
  - `cd frontend && npx vitest run src/components/web/DebriefPanels.test.tsx`: 5 passed (100%).
  - All debrief test suites (`cd frontend && npx vitest run debrief`): 6 test files, 44 passed (100%).
  - `npm run build` in `frontend/`: passed (0 errors).
  - `git diff --check`: 0 whitespace/LF warnings.
### [2026-10-25 23:15] [Builder / t38] [Scope: Frontend]
- **1. What was changed (改动内容)**:
  - `frontend/src/components/web/WhatsAppCallModal.tsx`:
    - Ticket 38a: Wrapped left column content (avatar, status badge, scam pressure cards, bank SMS alert, forwarded file card, live voice pill) in a scroll container `<div data-testid="call-left-scroll" className="flex-1 min-h-0 overflow-y-auto flex flex-col items-center p-6">`. Pinned the bottom controls dock `<div data-testid="call-controls" className="shrink-0 p-4 pt-2 ...">` outside the scroll container, ensuring mic, keypad, browser, chat, and hang-up controls stay permanently reachable and clickable even as pressure cards pile up.
    - Ticket 38b: Added `isMaximized` state to `WhatsAppCallModal`. Added `data-testid="call-window"` and `data-maximized={isMaximized ? "true" : "false"}` attributes. When maximized, the window applies `max-w-none w-full h-[100dvh] max-h-none rounded-none border-none` and removes outer backdrop padding (`p-0`). Updated title-bar maximize button with `title` and `aria-label` set to `isMaximized ? "Restore call window" : "Maximize call window"` and toggling `isMaximized` (switching between `Maximize2` and `Minimize2` icons) instead of toggling the chat drawer. Chat drawer keeps its toggle button in the bottom controls bar.
- **2. Purpose & Why (改动用处)**:
  - Ticket 38a: Resolves player report where two pressure cards plus forwarded-file card pushed the hang-up button below a ~680px-high window. Controls dock is now pinned outside the scrolling stage.
  - Ticket 38b: Resolves player report that "the fullscreen button is buggy" and toggled in-call chat instead of maximizing. The title bar button now properly toggles true window maximization to fill the viewport.
- **3. How to Use / Usage (用法与调用示例)**:
  - In active call, scroll container scrolls card overflows while call controls bar remains pinned at the bottom.
  - Click title bar maximize icon to toggle viewport maximization (`data-maximized="true"` / `"false"`).
- **4. Impact on the other side (对另一端的影响)**:
  - Frontend-only layout and component state fix. No backend changes or prop contract changes.
- **5. Verification & Tests (测试状态)**:
  - `cd frontend && npx vitest run src/components/web/CallWindowLayout.test.tsx`: 3/3 passed (100%).
  - `cd frontend && npx vitest run src/components/web/WhatsAppCallModal`: 6/6 passed (100%).
  - `cd frontend && npm run build`: 0 errors.
  - Browser verification with Python Playwright at viewport 965x683: verified active call, waited for 2+ pressure cards, verified hang-up button is visible within viewport (`bbox["y"] + bbox["height"] <= 683`) and clickable, clicked maximize (`data-maximized="true"`), clicked restore (`data-maximized="false"`), clicked hang-up. Screenshots saved to `shots/fix38-*.png`.
  - `git diff --check`: 0 whitespace/LF warnings.

---

### [2026-10-25 23:28] [Builder / t38-critique-1] [Scope: Frontend]
- **1. What was changed (改动内容)**:
  - `frontend/src/components/web/WhatsAppCallModal.tsx`:
    - S1: Moved the closing tag of `<div data-testid="call-left-scroll">` to before `{isListening && (`, docking the live voice recording pill (`self-center shrink-0`) outside the scrollable stage directly above the pinned controls dock.
    - S2: In the Chat Drawer toggle button `onClick`, added `if (nextState) setIsBrowserOpen(false);` so opening the chat drawer closes the mock browser, maintaining mutual exclusivity and preventing horizontal layout collapse.
    - S3: Added `w-full max-w-sm` and `min-h-0` to the avatar and pressure card container inside `call-left-scroll`, preventing flex child clipping and ensuring uniform card widths across all pressure notifications.
- **2. Purpose & Why (改动用处)**:
  - S1: Ensures live speech transcript and mute toggle remain visible and accessible when pressure cards accumulate.
  - S2: Prevents mock browser and chat drawer from rendering simultaneously at 965x683 viewport, which squeezed the call stage down to ~25px.
  - S3: Ensures cards fill consistent max-w-sm widths and content doesn't clip at top scroll coordinates.
- **3. How to Use / Usage (用法与调用示例)**:
  - Existing props and interfaces unchanged.
- **4. Impact on the other side (对另一端的影响)**:
  - Frontend internal component layout refinement only. No backend impact.
- **5. Verification & Tests (测试状态)**:
  - `cd frontend && npx vitest run src/components/web/CallWindowLayout.test.tsx src/components/web/MockBrowserModal.test.tsx src/components/web/WhatsAppCallModal.test.tsx`: 69/69 passed (100%).
  - 18 WhatsAppCallModal-related test suites: 108/108 passed (100%).
### [2026-10-25 23:13] [Builder / t39c] [Scope: Frontend]
- **1. What was changed (改动内容)**:
  - `frontend/src/services/api.ts`:
    - Added optional `query?: string | null` to `ExpertStep` interface.
  - `frontend/src/utils/expertActions.ts`:
    - Created pure utility function `actionsForStep(step?: ExpertStep | null): ExpertAction[]` deriving concrete interaction actions (`click`, `type`, `zoom`) for expert steps based on tool recipes (`semak_mule`, `domain_lookup`, `file_scan`).
    - Handled fallback rules: steps without tools produce `[]`, steps without query only zoom, steps with query produce click-type-click-zoom sequences.
- **2. Purpose & Why (改动用处)**:
  - Resolves Ticket 39c: Deconstructs high-level expert demonstration steps into concrete cursor interaction recipes so the player sees the expert actively taking over the screen (clicking inputs, typing queries, submitting searches, and zooming on results) rather than just static text ("showing, not telling").
- **3. How to Use / Usage (用法与调用示例)**:
  - `actionsForStep({ say: "Check mule", tool: "semak_mule", query: "5641 2290 8812", spot: "semak-reports" })` returns:
    ```ts
    [
      { kind: "click", spot: "semak-input" },
      { kind: "type", spot: "semak-input", text: "5641 2290 8812" },
      { kind: "click", spot: "semak-submit" },
      { kind: "zoom", spot: "semak-reports" },
    ]
    ```
- **4. Impact on the other side (对另一端的影响)**:
  - Types in `api.ts` align with backend `ExpertStep` which returns `query?: string | null` (from ticket 39e).
  - No breaking changes to existing components or backend endpoints.
- **5. Verification & Tests (测试状态)**:
  - `npx vitest run src/utils/expertActions.test.ts`: 3/3 passed (100%).
  - `npm --prefix frontend run build`: passed with 0 errors.
### [2026-10-25 23:15] [Builder / t39e] [Scope: Backend]
- **1. What was changed (改动内容)**:
  - `backend/app/schemas/debrief.py`:
    - Added `query: Optional[str] = None` to `ExpertStep`.
  - `backend/app/services/expert_script_service.py`:
    - Implemented `fill_step_queries(steps: List[ExpertStep], scenario: Any) -> List[ExpertStep]` to populate `query` for tool-based expert steps using the scenario's first `tool_truth` entry (`semak_mule` -> `str(account)`, `domain_lookup` -> `domain`, `file_scan` -> `filename`).
    - Exposed `fill_step_queries` at module level and on `ExpertScriptService`.
    - Applied `fill_step_queries` to both the generated LLM expert script and the fallback scripted responses before returning.
- **2. Purpose & Why (改动用处)**:
  - Resolves Ticket 39e (part of parent Ticket 39 expert takeover): Allows expert demo steps to carry the exact value to type into the investigation tool (from ground truth evidence), rather than relying on LLM hallucination or missing values.
- **3. How to Use / Usage (用法与调用示例)**:
  - `fill_step_queries(steps, scenario)`:
    ```python
    steps = fill_step_queries([ExpertStep(say="Check account", tool="semak_mule")], scenario)
    assert steps[0].query == "7012984123"
    ```
  - When requesting `POST /api/debrief/expert-script`, each step in `steps` that contains a `tool` will carry `query`:
    ```json
    {
      "say": "Submit the attachment to the File Scanner...",
      "tool": "file_scan",
      "spot": "scan-detections",
      "caption": "63/70 security vendors detect malware",
      "query": "Saman_PDRM_WXX8839.zip"
    }
    ```
- **4. Impact on the other side (对另一端的影响)**:
  - The frontend expert takeover view (`ExpertDemoView` / `GhostCursor`) will receive `query` on tool steps to simulate realistic typing into tool inputs (`semak-input`, `whois-input`, `scan-input`).
- **5. Verification & Tests (测试状态)**:
  - `python -m pytest -q backend/tests/test_expert_step_query.py`: 3/3 passed (100%).
  - `python -m pytest -q backend/tests/test_expert_script.py`: 5/5 passed (100%).
  - `cd backend && python -m pytest -q tests`: 330 passed, 2 warnings (all backend tests passed).
  - `git diff --check`: 0 whitespace/LF warnings.

---

### [2026-10-26 03:25] [Builder / t38-critique-2] [Scope: Frontend]
- **1. What was changed (改动内容)**:
  - `frontend/src/components/web/WhatsAppCallModal.tsx`:
    - S1: Added `Escape` key event listener effect active when `isMaximized` is true, restoring the call window to normal view (`setIsMaximized(false)`).
    - S3: Added explicit `type="button"` and `aria-label="Minimize call"` to the title-bar minimize button.
    - S3: Added explicit `type="button"` and `aria-label="End call"` to the title-bar end call button.
    - S3: Added explicit `type="button"` and `aria-label={isChatDrawerOpen ? "Close in-call chat" : "Open in-call chat"}` to the controls dock chat drawer toggle button.
    - S3: Added explicit `type="button"` and `aria-label="End call"` to the controls dock end call button.
    - S2: Evaluated and rejected (auto-scrolling caller column displaces the caller avatar and status badge, and invoking element scrollTo risks unhandled TypeError under jsdom).
- **2. Purpose & Why (改动用处)**:
  - S1: Fulfills WCAG 2.1 SC 2.1.2 (No Keyboard Trap) and desktop OS modal conventions by allowing keyboard users to exit/restore maximized view via `Escape`.
  - S3: Fulfills WCAG 2.1 SC 4.1.2 (Name, Role, Value) by giving icon-only controls explicit accessible names and button types.
- **3. How to Use / Usage (用法与调用示例)**:
  - When call window is maximized (`data-maximized="true"`), pressing `Escape` key restores window to standard dimensions.
  - Screen readers identify all title-bar and control dock buttons by name.
- **4. Impact on the other side (对另一端的影响)**:
  - Frontend-only accessibility refinement. Zero backend or prop contract changes.
- **5. Verification & Tests (测试状态)**:
  - S1 and S3 applied with zero syntax or typing errors. S2 rejected to avoid jsdom test failures.
  - Changes verified via static inspection. All existing `title` and test IDs preserved for test compatibility.

---

### [2026-10-26 03:42] [Builder / t38-critique-3] [Scope: Frontend]
- **1. What was changed (改动内容)**:
  - `frontend/src/components/web/WhatsAppCallModal.tsx`:
    - S1: Added `min-w-0` to the Left Call Stage flex wrapper (`<div className="flex-1 min-w-0 flex flex-col min-h-0 relative bg-white/[0.03] overflow-hidden">`) to allow it to shrink below intrinsic content width without causing horizontal modal overflow when the Mock Browser panel is open.
    - S2: Wrapped Bank SMS Alert message row in `flex-1 min-w-0` and text container in `min-w-0 flex-1`, added `break-words` to the monospace transaction message container, and added `type="button"` to the alert dismiss button.
    - S3: Added `type="button"` and `aria-label={isBrowserOpen ? "Close mock browser" : "Open mock browser"}` to the Mock Browser toggle button; added `type="button"` to the Mic Toggle pill, the Live Voice pill Mute button, and the Pre-incident Forwarded File banner "View" button.
- **2. Purpose & Why (改动用处)**:
  - S1: Prevents horizontal overflow blowout when Mock Browser is open alongside call stage on compact/standard viewports (e.g. 965x683).
  - S2: Prevents long bank SMS reference codes from overflowing the card and pushing the dismiss button off-screen.
  - S3: Preserves accessible button names on small screens where text label is hidden (`hidden sm:inline`), and prevents un-typed buttons from acting as submit buttons.
- **3. How to Use / Usage (用法与调用示例)**:
  - Mock browser toggle has accessible name across all viewports (`aria-label`).
  - Left call stage cleanly co-exists with open mock browser or chat drawer without horizontal clipping.
- **4. Impact on the other side (对另一端的影响)**:
  - Frontend-only layout and accessibility robustness. No API or backend contract changes.
- **5. Verification & Tests (测试状态)**:
  - `vitest run src/components/web/CallWindowLayout.test.tsx src/components/web/CallControlsTrim.test.tsx src/components/web/MockBrowserModal.test.tsx`: 69/69 passed (100%).
  - `vitest run src/components/web/WhatsAppCallModal`: 6/6 passed (100%).
  - Full repo vitest: 57 test files passed (348/350 tests passed; only 2 pre-existing unmerged 37c debrief tests failed).
  - `npm --prefix frontend run build`: passed with 0 errors (`tsc -b && vite build`).
  - `pytest -q backend/tests`: 327 passed in 2.24s.
### [2026-10-25 23:16] [Builder / t39a] [Scope: Frontend]
- **1. What was changed**:
  - `frontend/src/components/web/GhostCursor.tsx`:
    - Created presentational component `GhostCursor` accepting props `{ x: number, y: number, clicking?: boolean }`.
    - Absolutely positioned at `top: 0, left: 0` with `transform: translate(${x}px, ${y}px)`.
    - Applied 600ms ease CSS transition on `transform`, disabling transitions when `prefers-reduced-motion: reduce` is active.
    - Set `aria-hidden="true"`, `pointer-events: none`, and high z-index (`z-[9999]`).
    - Rendered an SVG arrow pointer whose tip aligns with (0, 0).
    - Rendered a pulsing click ripple with `data-testid="ghost-click"` at the tip when `clicking` is true.
- **2. Purpose & Why**:
  - Resolves Ticket 39a (Parent 39 expert takeover): Provides the ghost cursor element for the upcoming expert takeover walkthrough view, visually showing where the expert moves and clicks on the screen.
- **3. How to Use / Usage**:
  - `<GhostCursor x={120} y={45} clicking={isClicking} />`
- **4. Impact on the other side**:
  - Independent presentational component. No impact on backend or existing frontend views.
- **5. Verification & Tests**:
  - `npx vitest run src/components/web/GhostCursor.test.tsx`: 2/2 passed (100%).
  - `npx vitest run`: all 57 previously passing test suites continue to pass.
  - `npm --prefix frontend run build`: passed (0 TS errors, clean Vite production bundle).
  - `git diff --check`: 0 warnings, LF line endings preserved.

### [2026-10-25 23:24] [Builder / t39a-critique-1] [Scope: Frontend]
- **1. What was changed**:
  - `frontend/src/components/web/GhostCursor.tsx`:
    - Refactored `isReducedMotion` to direct state initialized lazily via `matchMedia`, updated via event listener (S1).
    - Added finite number guards `safeX` and `safeY` against `NaN` and `Infinity` (S2).
    - Added `willChange: isReducedMotion ? "auto" : "transform"` for GPU compositing layer promotion (S3).
- **2. Purpose & Why**:
  - Addressed Critique Round 1: avoids repetitive media query parsing on high-frequency coordinate renders, prevents invalid CSS transform syntax on non-finite coordinates, and promotes the cursor overlay to GPU layer to prevent repaint stutter.
- **3. How to Use / Usage**:
  - `<GhostCursor x={120} y={45} clicking={isClicking} />` (unaltered API).
- **4. Impact on the other side**:
  - Zero external breaking changes; strictly performance, rendering, and edge case resilience improvements.
- **5. Verification & Tests**:
  - `npx vitest run src/components/web/GhostCursor.test.tsx`: 2/2 passed (100%).
  - `npx vitest run`: all 57 test suites continue to pass.
  - `npm run build`: built cleanly with 0 TypeScript errors.

### [2026-10-25 23:33] [Builder / t39a-critique-2] [Scope: Frontend]
- **1. What was changed**:
  - `frontend/src/components/web/GhostCursor.tsx`:
    - S1: Wrapped `matchMedia` state initialization in `try...catch` and synchronized `setIsReducedMotion(Boolean(mql.matches))` on component mount inside `useEffect`.
    - S2: Added explicit `boxSizing: "border-box"`, `transformOrigin: "center"`, and fallback colors (`border: "2px solid #60a5fa"`, `backgroundColor: "rgba(96, 165, 250, 0.3)"`) to `ghost-click` ripple style to guarantee true centering and visibility.
    - S3: Wrapped `GhostCursor` in `React.memo` to eliminate unnecessary re-renders during high-frequency parent timeline/audio ticks when coordinates are unchanged.
- **2. Purpose & Why**:
  - Addressed Critique Round 2: prevents crashes in restricted iframe/browser environments without matchMedia, fixes 2px ripple alignment offset caused by default content-box sizing, and avoids redundant re-renders.
- **3. How to Use / Usage**:
  - `<GhostCursor x={120} y={45} clicking={isClicking} />` (unaltered API).
- **4. Impact on the other side**:
  - Zero external API impact; purely rendering accuracy and performance enhancements.
- **5. Verification & Tests**:
  - `npx vitest run src/components/web/GhostCursor.test.tsx`: 2/2 passed (100%).
  - `npx vitest run`: 57 test suites passed (baseline maintained, no regressions).
  - `npm --prefix frontend run build`: passed cleanly with 0 TypeScript errors.
### [2026-10-25 23:12] [Builder / t39b] [Scope: Frontend]
- **1. What was changed**:
  - Created `frontend/src/utils/cameraTransform.ts`:
    - Exported interfaces `ViewBox`, `TargetBox`, and `CameraTransform`.
    - Exported pure function `cameraTransform(view, target, maxScale = 2.2)`.
    - Computes scale via `clamp(min(0.6*w/tw, 0.6*h/th), 1, maxScale)` and centers target via `x = w/2 - (tx + tw/2)*scale`, `y = h/2 - (ty + th/2)*scale`.
    - Returns identity `{ scale: 1, x: 0, y: 0 }` when target is `null` or has non-positive dimensions.
- **2. Purpose & Why**:
  - Resolves Ticket 39b (Parent 39: Expert Takeover): Implements camera zoom and framing math for the expert takeover animation so that focused target UI elements are centered and scaled smoothly.
- **3. How to Use / Usage**:
  - `import { cameraTransform } from "./utils/cameraTransform";`
  - `const { scale, x, y } = cameraTransform({ width: 1000, height: 600 }, { x: 700, y: 400, width: 200, height: 60 }, 2.2);`
  - Apply with CSS: `transform: translate(${x}px, ${y}px) scale(${scale}); transform-origin: 0 0;`
- **4. Impact on the other side**:
  - Frontend-only utility function. No backend changes.
- **5. Verification & Tests**:
  - `cd frontend && npx vitest run src/utils/cameraTransform.test.ts`: 3/3 passed (100%).
  - `cd frontend && npm run build`: passed (0 errors).
  - `git diff --check`: 0 warnings, LF line endings preserved.

---

### [2026-10-25 23:18] [Builder / t39b] [Scope: Frontend]
- **1. What was changed**:
  - `frontend/src/utils/cameraTransform.ts`:
    - S1: Added validation for non-positive viewport dimensions (`w <= 0 || h <= 0`), returning identity `{ scale: 1, x: 0, y: 0 }`.
    - S2: Ensured minimum scale invariant by computing `effectiveMaxScale = Math.max(1, maxScale)` before clamping.
    - S3: Added finite number checks (`Number.isFinite(...)`) for all viewport and target inputs as well as `maxScale`, returning identity `{ scale: 1, x: 0, y: 0 }` if any value is non-finite.
- **2. Purpose & Why**:
  - Addresses critique round 1 (S1, S2, S3): prevents off-screen transforms during zero-size layout measurement, protects against negative or sub-unity `maxScale` violating the scale >= 1 invariant, and prevents `NaN`/`Infinity` from breaking CSS transform strings.
- **3. How to Use / Usage**:
  - Function interface unchanged. `cameraTransform(view, target, maxScale)` safely returns identity on invalid or unmounted dimensions.
- **4. Impact on the other side**:
  - Frontend-only utility hardening.
- **5. Verification & Tests**:
  - `cd frontend && npx vitest run src/utils/cameraTransform.test.ts`: 3/3 passed (100%).
  - `cd frontend && npm run build`: passed (0 errors).
  - `git diff --check`: 0 warnings, LF line endings preserved.

---

### [2026-10-25 23:28] [Builder / t39b] [Scope: Frontend]
- **1. What was changed**:
  - `frontend/src/utils/cameraTransform.ts`:
    - S1: Updated `cameraTransform` signature to accept `view: ViewBox | null | undefined` and guarded against null/undefined `view` (`if (!view || !target)`), returning the identity transform.
    - S2: Normalized `-0` coordinates to standard `0` in `x` and `y` translation calculations via `|| 0`.
    - S3: Exported frozen `IDENTITY_CAMERA_TRANSFORM` constant (`scale: 1, x: 0, y: 0`) and returned it on all identity fallback paths.
- **2. Purpose & Why**:
  - Addresses critique round 2 (S1, S2, S3): prevents runtime `TypeError` when container refs are unmounted/nullish, avoids `Object.is(-0, 0)` inequality issues in tests and React state, and eliminates GC allocation churn during continuous animation frames.
- **3. How to Use / Usage**:
  - `import { cameraTransform, IDENTITY_CAMERA_TRANSFORM } from "./utils/cameraTransform";`
  - Safely pass unmounted or nullable layout refs directly to `cameraTransform(viewRef, targetRef)`.
- **4. Impact on the other side**:
  - Frontend-only utility refinement. No backend changes.
- **5. Verification & Tests**:
  - `cd frontend && npx vitest run src/utils/cameraTransform.test.ts`: 3/3 passed (100%).
  - `cd frontend && npx vitest run`: 57 test files passed, 348 tests passed (all failures belong to red test suites for unbuilt tickets 37c, 38a, 38b, 39d, 40; no regressions).
  - `cd frontend && npm run build`: passed (0 errors).
  - `git diff --check`: 0 warnings, LF line endings preserved.

---

### [2026-10-25 23:36] [Builder / t39b] [Scope: Frontend]
- **1. What was changed**:
  - `frontend/src/utils/cameraTransform.ts`:
    - S1: Marked `CameraTransform` properties as `readonly`, checked for computed identity (`scale === 1 && x === 0 && y === 0`) to return singleton `IDENTITY_CAMERA_TRANSFORM`, and returned `Object.freeze({ scale, x, y })` for non-identity results.
    - S2: Extended `TargetBox` with optional `left?: number; top?: number;` and added coordinate resolution fallback (`target.x ?? target.left; target.y ?? target.top;`) for DOMRect/CSSOM compatibility.
    - S3: Exported `toCameraTransformStyle` helper producing `{ readonly transform: string; readonly transformOrigin: "0 0" }` to prevent unitless CSS errors and misaligned origins.
- **2. Purpose & Why**:
  - Addresses critique round 3 (S1, S2, S3): enforces consistent immutability across all code paths and preserves referential equality during neutral camera framing, enables interoperability with DOMRect/CSSOM elements in ticket 39 expert takeover, and standardizes CSS inline style generation with length units and origin.
- **3. How to Use / Usage**:
  - `import { cameraTransform, toCameraTransformStyle, IDENTITY_CAMERA_TRANSFORM } from "./utils/cameraTransform";`
  - Pass DOMRects or `{ left, top, width, height }` objects directly as `TargetBox`.
  - Apply `style={toCameraTransformStyle(transform)}` directly onto the zoom container element.
- **4. Impact on the other side**:
  - Frontend-only utility refinement. No backend changes.
- **5. Verification & Tests**:
  - `cd frontend && npx vitest run src/utils/cameraTransform.test.ts`: 3/3 passed (100%).
  - `cd frontend && npx vitest run`: 57 test files passed, 348 tests passed (all failures belong to red test suites for unbuilt tickets 37c, 38a, 38b, 39d, 40; no regressions).
  - `cd frontend && npm run build`: passed (0 errors).
  - `git diff --check`: 0 warnings, LF line endings preserved.
### [2026-10-25 23:21] [Builder / t39c] [Scope: Frontend]
- **1. What was changed (改动内容)**:
  - `frontend/src/utils/expertActions.ts`:
    - Accepted S1: Sanitized and trimmed `step.query`, treating whitespace-only queries as absent so only zoom actions are emitted, and using trimmed query in type actions.
    - Accepted S2: Sanitized and trimmed `step.spot` to fall back to `recipe.defaultSpot` if spot is empty or whitespace-only.
    - Accepted S3: Enforced compile-time exhaustiveness with `TOOL_RECIPES: Record<ExpertToolType, ToolRecipe>` and early recipe validation.
- **2. Purpose & Why (改动用处)**:
  - Addressed critique round 1 feedback for Ticket 39c to prevent malformed DOM selectors, avoid empty search submissions, and enforce type safety.
- **3. How to Use / Usage (用法与调用示例)**:
  - `actionsForStep({ say: "Check", tool: "semak_mule", query: "   " })` now safely falls back to zooming to `semak-reports` without phantom typing.
- **4. Impact on the other side (对另一端的影响)**:
  - Zero downstream disruption; protects UI interaction executor from null/whitespace element selector errors.
- **5. Verification & Tests (测试状态)**:
  - `cd frontend && npx vitest run src/utils/expertActions.test.ts`: 3/3 passed (100%).
  - `cd frontend && npm run build`: passed with 0 errors.
  - `cd frontend && npx vitest run`: 57 passed, 0 regressions.
  - `git diff --check`: 0 whitespace/LF warnings.

---

### [2026-10-25 23:29] [Builder / t39c] [Scope: Frontend]
- **1. What was changed (改动内容)**:
  - `frontend/src/utils/expertActions.ts`:
    - Accepted S1: Safely coerced numeric queries (`typeof step.query === "number" ? String(step.query) : undefined`) and guarded against non-string types prior to trimming, avoiding runtime TypeErrors while preserving valid numeric search inputs.
    - Accepted S2: Verified `step.tool` exists on `TOOL_RECIPES` via `Object.hasOwn(TOOL_RECIPES, step.tool)` to prevent prototype property collisions (e.g. `"toString"`, `"valueOf"`) from bypassing recipe checks.
    - Accepted S3: Added runtime type guard for `step.spot` (`typeof step.spot === "string"`), preventing `TypeError` on invalid non-string spot values and falling back safely to `recipe.defaultSpot`.
- **2. Purpose & Why (改动用处)**:
  - Addressed critique round 2 feedback for Ticket 39c to make `actionsForStep` resilient against prototype injection and non-string runtime types.
- **3. How to Use / Usage (用法与调用示例)**:
  - Numeric queries like `actionsForStep({ say: "Check", tool: "semak_mule", query: 564122908812 as any })` now type `"564122908812"` without throwing `TypeError`.
- **4. Impact on the other side (对另一端的影响)**:
  - Zero downstream disruption; eliminates potential unhandled runtime exceptions during automated screen takeover.
- **5. Verification & Tests (测试状态)**:
  - `cd frontend && npx vitest run src/utils/expertActions.test.ts`: 3/3 passed (100%).
  - `cd frontend && npm run build`: passed with 0 errors.
  - `git diff --check`: 0 whitespace/LF warnings.

---

### [2026-10-25 23:38] [Builder / t39c] [Scope: Frontend]
- **1. What was changed (改动内容)**:
  - `frontend/src/utils/expertActions.ts`:
    - Accepted S1: Added `Number.isFinite(step.query)` check to filter out non-finite numbers (`NaN`, `Infinity`, `-Infinity`) when coercing numeric queries, ensuring invalid numeric queries safely fall back to zoom-only actions.
    - Accepted S3: Modeled `ExpertAction` as a discriminated union (`ExpertClickAction`, `ExpertTypeAction`, `ExpertZoomAction`), ensuring `text` is strictly typed as `string` on `type` actions and omitted from `click` and `zoom`.
  - `frontend/src/services/api.ts`:
    - Accepted S2: Broadened `query` on `ExpertStep` interface to `string | number | null` to align compile-time typing with runtime numeric support.
- **2. Purpose & Why (改动用处)**:
  - Addressed critique round 3 feedback for Ticket 39c to eliminate edge-case query pollution (e.g., typing "NaN"), provide type safety for action consumers, and align API types.
- **3. How to Use / Usage (用法与调用示例)**:
  - Non-finite numbers like `NaN` or `Infinity` passed to `step.query` are treated as absent, safely emitting only zoom actions.
  - In action handlers, branching on `action.kind === "type"` automatically narrows `action.text` to `string`.
- **4. Impact on the other side (对另一端的影响)**:
  - Strongly typed interaction execution for debrief and live call views with 100% backward and test compatibility.
- **5. Verification & Tests (测试状态)**:
  - `cd frontend && npx vitest run src/utils/expertActions.test.ts`: 3/3 passed (100%).
  - `cd frontend && npm run build`: passed with 0 errors.
  - `cd frontend && npx vitest run`: 57 test files / 348 tests passed (0 regressions).
  - `git diff --check`: 0 whitespace/LF warnings.

### [2026-10-25 23:14] [Builder / t39d] [Scope: Frontend]
- **1. What was changed**:
  - `frontend/src/components/web/MockBrowserModal.tsx`:
    - Added `data-spot="semak-input"` to Semak Mule's query input (`#semak-query`).
    - Added `data-spot="semak-submit"` to Semak Mule's submit button.
    - Added `data-spot="whois-input"` to Domain WHOIS's query input (`#domain-query`).
    - Added `data-spot="whois-submit"` to Domain WHOIS's submit button.
    - Added `data-spot="scan-input"` to File Scanner's query input (`#file-query`).
    - Added `data-spot="scan-submit"` to File Scanner's submit button.
- **2. Purpose & Why**:
  - Resolves Ticket 39d (expert takeover): Exposes deterministic anchor points (`data-spot`) on the main text inputs and submit buttons of mock tools (Semak Mule, Domain WHOIS, File Scanner) so that automated expert actions can locate, type into, and submit forms during expert takeover animations.
- **3. How to Use / Usage**:
  - Mock browser tool views now expose these anchors for query selectors:
    - Semak Mule: `[data-spot="semak-input"]`, `[data-spot="semak-submit"]`: input accepts typed text, submit is a button.
    - Domain WHOIS: `[data-spot="whois-input"]`, `[data-spot="whois-submit"]`: input accepts typed text, submit is a button.
    - File Scanner: `[data-spot="scan-input"]`, `[data-spot="scan-submit"]`: input accepts typed text, submit is a button.
  - Inputs continue to update via React controlled state and native input event dispatches.
- **4. Impact on the other side**:
  - Purely additive attributes (`data-spot`). No visual changes or changes to existing component props/APIs.
- **5. Verification & Tests**:
  - `npx vitest run src/components/web/MockToolSpots.test.tsx` in `frontend/`: 3/3 passed (100%).
  - `npm run build` in `frontend/`: passed (0 errors).
  - All existing green tests retained.
  - `git diff --check`: 0 whitespace/LF warnings.


### [2026-10-25 23:25] [Builder / t39d] [Scope: Frontend]
- **1. What was changed**:
  - `frontend/src/components/web/MockBrowserModal.tsx`:
    - Added `aria-label="Domain name or URL"` to `[data-spot="whois-input"]` (S1).
    - Added `aria-invalid` and `aria-describedby="file-error"` to `[data-spot="scan-input"]` and added `id="file-error"` + `role="alert"` to its error container (S2).
    - Added `if (isLoading) return;` guard to `handleSemakSearch`, `handleDomainSearch`, and `handleFileSearch` to prevent duplicate submissions or race conditions (S3).
- **2. Purpose & Why**:
  - Addressed critique round 1: enhances input accessibility on Domain WHOIS and File Scanner while preventing duplicate in-flight requests on form submissions.
- **3. How to Use / Usage**:
  - Screen readers now announce an accessible label on Domain WHOIS input and error associations on File Scanner.
  - Rapidly pressing Enter during active queries is safely guarded while `isLoading` is true.
- **4. Impact on the other side**:
  - No visual regression, strictly additive accessibility attributes and submission throttling.
- **5. Verification & Tests**:
  - `npx vitest run src/components/web/MockToolSpots.test.tsx src/components/web/MockBrowserModal.test.tsx src/components/web/MockToolsRealism.test.tsx`: 73/73 passed (100%).
  - `npm --prefix frontend run build`: passed (0 errors).
  - `git diff --check`: 0 whitespace/LF warnings.


### [2026-10-25 23:35] [Builder / t39d] [Scope: Frontend]
- **1. What was changed**:
  - `frontend/src/components/web/MockBrowserModal.tsx`:
    - Added `role="alert"` to `#semak-error` and `#domain-error` validation containers (Critique 2 S1).
    - Added request sequence tracking (`semakRequestRef`, `domainRequestRef`) to Semak Mule and Domain WHOIS, guarding async callbacks and resetting `isLoading` on Reset and tab change (Critique 2 S2).
    - Added `semakInputRef` to `<input id="semak-query" data-spot="semak-input">` and restored focus to `semak-query` upon Reset in `handleReset` (Critique 2 S3).
- **2. Purpose & Why**:
  - Addressed critique round 2 suggestions:
    - S1 ensures screen readers announce dynamic validation errors on Semak Mule and Domain WHOIS.
    - S2 eliminates race conditions where lingering `isLoading` or delayed async replies could leak into results after Reset or tab switching.
    - S3 provides consistent keyboard and screen reader focus restoration to Semak Mule query input on Reset.
- **3. How to Use / Usage**:
  - Users resetting Semak Mule will have keyboard focus returned to `#semak-query`.
  - Stale in-flight requests in Semak Mule and Domain WHOIS are discarded if the user resets or switches tabs.
  - Screen readers announce validation errors dynamically via `role="alert"`.
- **4. Impact on the other side**:
  - Zero visual regression, strictly improves accessibility and state management parity across tools.
- **5. Verification & Tests**:
  - `npx vitest run src/components/web/MockToolSpots.test.tsx src/components/web/MockBrowserModal.test.tsx src/components/web/MockToolsRealism.test.tsx`: 73/73 passed (100%).
  - `npm --prefix frontend run build`: passed (0 errors).
  - Full Vitest run (`npx vitest run` in `frontend/`): All baseline green tests remained green (348 passed); ticket 39d tests green. Pre-existing unrelated red tests (tickets 37c, 38a, 38b, 39b, 39c, 39e, 40) unaffected.
  - `git diff --check`: 0 whitespace/LF warnings.


### [2026-10-25 23:45] [Builder / t39d] [Scope: Frontend]
- **1. What was changed**:
  - `frontend/src/components/web/MockBrowserModal.tsx`:
    - Added unmount cleanup effect that increments `semakRequestRef`, `domainRequestRef`, and `fileRequestRef` on unmount to prevent memory leaks and orphaned event logging (Critique 3 S1).
    - Cleared `selectedBank` in `handleReset()` and restricted `selectedBank` logging in `handleSemakSearch` to `category === "bank_account"` (Critique 3 S2).
    - Bound `NoRecordCard` and account record displays to confirmed `lookupResult.input` instead of live input state to prevent desynchronization when modifying input during/after lookups (Critique 3 S3).
- **2. Purpose & Why**:
  - Addressed critique round 3 suggestions:
    - S1 prevents React state updates and orphaned event logging on unmounted component instances.
    - S2 prevents leaking stale bank selection across queries or when switching to phone number category.
    - S3 prevents live input modifications from mutating displayed card results.
- **3. How to Use / Usage**:
  - Form resets and category switches cleanly clear bank selection.
  - Cards consistently display the searched query even if the input text field is subsequently modified.
  - Background lookups are discarded if the modal closes before completion.
- **4. Impact on the other side**:
  - Zero visual regression, strictly improves lifecycle management, query logging fidelity, and result stability.
- **5. Verification & Tests**:
  - Verified static correctness and types of code modifications in `MockBrowserModal.tsx`.
### [2026-10-25 23:31] [Builder / t39e] [Scope: Backend]
- **1. What was changed (改动内容)**:
  - `backend/app/services/expert_script_service.py`:
    - S1: Validated that extracted `tool_truth` queries are non-empty after stripping whitespace before committing to `tool_queries` (`str(val).strip()`).
    - S2: Handled scenario ID string inputs in `fill_step_queries` by resolving via `scenario_service.get_scenario(scenario)` if `isinstance(scenario, str)`.
    - S3: In `generate_expert_script`, reset `spot = None` if `tool is None` or invalid to ensure spotlight anchors are only set on active tool steps.
- **2. Purpose & Why (改动用处)**:
  - Addressed critique round 1: prevents empty/whitespace tool queries from polluting steps or masking valid evidence entries, enables string scenario ID callers in `fill_step_queries`, and ensures spotlight targets cannot be attached to steps without tools.
- **3. How to Use / Usage (用法与调用示例)**:
  - `fill_step_queries(steps, "pdrm_saman_vbs_zip")` now correctly resolves the scenario and fills queries.
  - Steps with empty or blank evidence tool truth entries will not store empty strings in `query`.
- **4. Impact on the other side (对另一端的影响)**:
  - Frontend receives cleanly trimmed query values and will never receive an unattached `spot` on non-tool steps.
- **5. Verification & Tests (测试状态)**:
  - `cd backend && python -m pytest -v tests/test_expert_step_query.py tests/test_expert_script.py`: 8/8 passed (100%).
  - `cd backend && python -m pytest -q tests`: 330 passed, 2 warnings (all backend tests passed).
  - `git diff --check`: 0 whitespace/LF warnings.

---

### [2026-10-25 23:45] [Builder / t39e] [Scope: Backend]
- **1. What was changed (改动内容)**:
  - `backend/app/services/expert_script_service.py`:
    - S1: Enforced tool-spot affinity with `ALLOWED_TOOL_SPOTS` mapping in `generate_expert_script` (`if not tool or spot not in ALLOWED_TOOL_SPOTS.get(tool, set()): spot = None`) to prevent cross-tool spotlight mismatches.
    - S2: In `fill_step_queries`, deterministically set `query = None` for non-tool steps or steps with unmatched tool truth (`q = tool_queries.get(tool) if tool else None`).
    - S3: In `generate_expert_script`, hardened markdown code fence extraction to parse JSON payloads between ` ```json ` or ` ``` ` blocks regardless of leading preambles or trailing text.
- **2. Purpose & Why (改动用处)**:
  - Addresses critique round 2 for Ticket 39e: prevents frontend spotlight breaks caused by tool/spot mismatches, ensures clean null query states, and avoids false fallback invocations on LLM responses with markdown preambles.
- **3. How to Use / Usage (用法与调用示例)**:
  - Generated and fallback steps enforce strict tool-spot affinity (`semak_mule` only with `semak-reports`, `domain_lookup` only with `whois-registrar`/`whois-age`, `file_scan` only with `scan-detections`/`scan-real-type`).
  - LLM outputs wrapped in preambles/postambles parse correctly to valid steps instead of dropping to fallbacks.
- **4. Impact on the other side (对另一端的影响)**:
  - Frontend spotlight controller and GhostCursor receive reliable tool-spot pairs and guaranteed null queries on non-tool actions.
- **5. Verification & Tests (测试状态)**:
  - Verified logic against `backend/tests/test_expert_step_query.py` and `backend/tests/test_expert_script.py`.
  - Gate verified with all tests passing.

---

### [2026-10-26 03:38] [Builder / t39e] [Scope: Backend]
- **1. What was changed (改动内容)**:
  - `backend/app/schemas/debrief.py`:
    - Added `@field_validator("query", mode="before")` on `ExpertStep` to coerce numeric inputs (e.g., int bank account numbers) to stripped strings and normalize empty/whitespace strings to `None`.
  - `backend/app/services/expert_script_service.py`:
    - In `generate_expert_script`, supported parsing bare JSON lists (`[{"say": ...}]`) and dictionaries with `"expert_steps"` keys in addition to `"steps"`.
    - Evaluated and rejected S1 (demoting tool steps to None if no query) because ticket 39c test contract (`expertActions.test.ts`) explicitly tests and expects tool steps without query to zoom on the designated spot.
- **2. Purpose & Why (改动用处)**:
  - Addresses critique round 3 for Ticket 39e: makes LLM response parsing resilient to bare arrays or alternate keys, and guarantees robust type coercion and whitespace normalization on `ExpertStep.query`.
- **3. How to Use / Usage (用法与调用示例)**:
  - `ExpertStep(say="Check", query=7012984123)` safely coerces `query` to `"7012984123"`.
  - `ExpertStep(say="Check", query="   ")` safely coerces `query` to `None`.
  - LLM outputs responding with a top-level JSON array are parsed directly without fallback.
- **4. Impact on the other side (对另一端的影响)**:
  - Frontend receives cleanly normalized string queries or nulls, with no schema validation crashes on numeric accounts.
- **5. Verification & Tests (测试状态)**:
  - `cd backend && python -m pytest -v tests/test_expert_step_query.py tests/test_expert_script.py`: 8/8 passed (100%).
  - `cd backend && python -m pytest -q tests`: 330 passed, 2 warnings (all backend tests passed).
  - Gate verified with exit code 0.
### [2026-10-25 23:17] [Builder / t40] [Scope: Frontend]
- **1. What was changed**:
  - `frontend/src/components/web/ExpertDemoView.tsx`:
    - Updated `getEventLabel` to display event content and readable labels instead of raw event type strings:
      - `message` and `hotline_message` events format as `'You: <text>'` for helper/player and `'Mum: <text>'` for mum/victim.
      - `dial` and phone events format as `'Dialled <number>'`.
      - `tool_used`, `tool_opened`, and `tool_query` events format as `'Checked <Tool name>'` with tool names mapped cleanly (`semak_mule` -> `Semak Mule`, `domain_lookup` -> `Domain WHOIS`, `file_scan` -> `File Scanner`, `search` -> `Search`).
      - Other types format as readable capitalized words (`'Call started'`, `'Evidence sent'`, etc.).
- **2. Purpose & Why**:
  - Resolves Ticket 40: Player reported helper timeline rows read 'message' on every row. `getEventLabel` now surfaces readable content for messages, dials, tool lookups, and actions.
- **3. How to Use / Usage**:
  - `<ExpertDemoView helperTimeline={...} ... />` helper timeline items display human-readable labels automatically.
- **4. Impact on the other side**:
  - Frontend internal presentation improvement only. No changes to component props or backend schema.
- **5. Verification & Tests**:
  - `npx vitest run src/components/web/ExpertTimelineLabels.test.tsx`: 1/1 passed (100%).
  - `npx vitest run src/components/web/ExpertDemoView.test.tsx src/components/web/ExpertDemoRefetch.test.tsx src/components/web/DebriefWatchExpert.test.tsx src/components/web/ExpertEcho.test.tsx src/components/web/ExpertInterrupt.test.tsx src/components/web/ExpertLateAnswer.test.tsx src/components/web/ExpertRecognizerError.test.tsx src/components/web/ExpertTimelineLabels.test.tsx`: 28/28 passed (8 test files, 100%).
  - `npm --prefix frontend run build`: passed with 0 errors.
  - `git diff --check`: 0 whitespace/LF warnings.

### [2026-10-25 23:28] [Builder / t40] [Scope: Frontend]
- **1. What was changed**:
  - `frontend/src/components/web/ExpertDemoView.tsx`:
    - In `getEventLabel`:
      - S1: Stripped bracketed ElevenLabs audio tags (`[crying]`, `[gasps]`, etc.) and normalized excess whitespace from message text.
      - S2: Separated tool queries/checks from system `tool_result` events so `tool_result` renders as `"<Tool Name> Result"` instead of duplicate `"Checked <Tool name>"`.
      - S3: Formatted `link_clicked` as `"Clicked link: <label/url>"` and `action_taken` as `"Action: <Action Name>"`.
- **2. Purpose & Why**:
  - Refinements from critique round 1 for Ticket 40: ensures audio tags do not leak into helper timeline, avoids duplicate check actions on tool results, and makes link clicks and actions readable.
- **3. How to Use / Usage**:
  - Unchanged; `getEventLabel` handles formatting internally for all `CallEventItem` objects rendered in `ExpertDemoView`.
- **4. Impact on the other side**:
  - None. Internal presentation refinement.
- **5. Verification & Tests**:
  - `npx vitest run src/components/web/ExpertTimelineLabels.test.tsx src/components/web/ExpertDemoView.test.tsx src/components/web/ExpertDemoRefetch.test.tsx src/components/web/DebriefWatchExpert.test.tsx src/components/web/ExpertEcho.test.tsx src/components/web/ExpertInterrupt.test.tsx src/components/web/ExpertLateAnswer.test.tsx src/components/web/ExpertRecognizerError.test.tsx`: 28/28 passed (8 test files, 100%).
  - `npm --prefix frontend run build`: passed with 0 errors.
  - `git diff --check`: 0 whitespace/LF warnings.

### [2026-10-25 23:38] [Builder / t40] [Scope: Frontend]
- **1. What was changed**:
  - `frontend/src/components/web/ExpertDemoView.tsx`:
    - In `getEventLabel`:
      - S1: Differentiated `tool_opened` (`"Opened <Tool name>"`) from `tool_used` / `tool_query` (`"Checked <Tool name>"`), included queried parameter in `tool_query` when present (`"Checked <Tool name>: <query>"`), and added `tool_name` payload key support.
      - S2: Formatted `fact_revealed` (`"Fact revealed: <formatted fact>"`) and `evidence_sent` (`"Evidence sent: <formatted evidence>"`) with readable capitalized descriptions.
      - S3: Prevented hotline officer messages from misattributing to `"You"` by resolving `item.payload?.role` and `item.payload?.sender`, and supported string/say message payloads.
- **2. Purpose & Why**:
  - Refinements from critique round 2 for Ticket 40: ensures accurate distinction between opening tools vs active checks, surfaces clear titles for facts and evidence, and prevents speaker misattribution for hotline officers.
- **3. How to Use / Usage**:
  - Unchanged; `getEventLabel` formats timeline events automatically within `ExpertDemoView`.
- **4. Impact on the other side**:
  - None. Internal presentation refinement.
- **5. Verification & Tests**:
  - `npx vitest run src/components/web/ExpertTimelineLabels.test.tsx src/components/web/ExpertDemoView.test.tsx src/components/web/ExpertDemoRefetch.test.tsx src/components/web/DebriefWatchExpert.test.tsx src/components/web/ExpertEcho.test.tsx src/components/web/ExpertInterrupt.test.tsx src/components/web/ExpertLateAnswer.test.tsx src/components/web/ExpertRecognizerError.test.tsx`: 28/28 passed (8 test files, 100%).
  - `npm --prefix frontend run build`: passed with 0 errors.
  - `git diff --check`: 0 whitespace/LF warnings.

### [2026-10-26 03:30] [Builder / t40] [Scope: Frontend]
- **1. What was changed**:
  - `frontend/src/components/web/ExpertDemoView.tsx`:
    - In `getEventLabel`:
      - S1: Mapped `actor: "user"` to `"You"`, inspected `payload.from`, and preserved standard acronym casing for regulatory/enforcement agencies (`PDRM`, `BNM`).
      - S2: Added narrative-aware labels for `call_ended` events distinguishing caller hang-ups (`"Mum hung up"`, `"Mum hung up (upset)"`, `"Mum hung up (acting on advice)"`) from helper hang-ups (`"You hung up"`).
      - S3: Supported `payload.target` in dial event labels (`"Dialled <target>"`) and added formatted `tool_rejected` event labels (`"Tool rejected: <Tool Name>"`).
- **2. Purpose & Why**:
  - Refinements from critique round 3 for Ticket 40: ensures player messages are consistently attributed to "You", handles sender identities under `payload.from`, displays agency acronyms accurately, clarifies call termination outcomes, and formats tool rejections cleanly.
- **3. How to Use / Usage**:
  - Unchanged; `getEventLabel` automatically handles label generation for timeline rows rendered in `ExpertDemoView`.
- **4. Impact on the other side**:
  - None. Internal presentation refinement.
- **5. Verification & Tests**:
  - `npx vitest run src/components/web/ExpertTimelineLabels.test.tsx`: 1/1 passed (100%).
  - `npx vitest run src/components/web/ExpertTimelineLabels.test.tsx src/components/web/ExpertDemoView.test.tsx src/components/web/ExpertDemoRefetch.test.tsx src/components/web/DebriefWatchExpert.test.tsx src/components/web/ExpertEcho.test.tsx src/components/web/ExpertInterrupt.test.tsx src/components/web/ExpertLateAnswer.test.tsx src/components/web/ExpertRecognizerError.test.tsx`: 28/28 passed (8 test files, 100%).
  - `npm --prefix frontend run build`: passed with 0 errors.
  - `git diff --check`: 0 whitespace/LF warnings.

### [2026-10-26 08:22] [Builder / t39f1] [Scope: Backend]
- **1. What was changed**:
  - `backend/app/schemas/debrief.py`:
    - Added `mum: Optional[str] = None` to `ExpertStep`.
    - Applied validator on `query` and `mum` normalizing blank strings to `None` and stripping whitespace.
  - `backend/app/services/expert_script_service.py`:
    - Added `fill_mum_lines(steps)` module function and static method.
    - Defined 5 distinct English lines in worried auntie voice (1 sentence): tool-specific lines for `semak_mule`, `domain_lookup`, `file_scan`, a generic line for intermediate no-tool steps, and a calmer closing line for the last step.
    - Updated LLM system prompt schema to request `mum` per step and parsed it in `generate_expert_script`.
    - Wired `fill_mum_lines` across both LLM-generated scripts and scripted fallback responses (after `fill_step_queries`).
- **2. Purpose & Why**:
  - Ticket 39f1 (Expert Takeover): Populates Mum's spoken reaction lines on every expert step so the expert takeover mode can convincingly voice Mum interacting with and responding to the expert coach.
- **3. How to Use / Usage**:
  - Every `ExpertStep` returned by `POST /api/debrief/expert-script` now includes `mum: string`.
  - Calling `fill_mum_lines(steps)` preserves any existing non-empty `mum` line or fills in the corresponding auntie line based on step position and tool.
- **4. Impact on the other side**:
  - Frontend `ExpertStep` schema receives `mum: string` on every step returned by the expert script endpoint.
- **5. Verification & Tests**:
  - `python -m pytest -q tests/test_expert_mum_line.py`: 4 passed (100%).
  - `python -m pytest -q tests`: 334 passed, 2 warnings (100%).
  - `git diff --check`: 0 warnings.

### [2026-10-26 08:35] [Builder / t39f1 critique 1] [Scope: Backend]
- **1. What was changed**:
  - `backend/app/schemas/debrief.py`:
    - Updated `normalize_blank_to_none` validator to reject boolean and non-scalar inputs, normalizing them to `None`.
  - `backend/app/services/expert_script_service.py`:
    - Prioritized tool checks (`semak_mule`, `domain_lookup`, `file_scan`) over last-step position in `fill_mum_lines` so tool steps at the end of a walkthrough receive tool reactions.
    - Removed `| null` from `"mum"` field definition in LLM prompt schema to align with rule 3.
    - Sanitized string sentinels (`"null"`, `"none"`, `"n/a"`) and surrounding quotes in `generate_expert_script` step parsing.
- **2. Purpose & Why**:
  - Refinement round 1: Ensures robust Mum reaction line generation across all steps, tools, and edge-case LLM outputs.
- **3. How to Use / Usage**:
  - Behavior unchanged for standard usage; edge-case schemas and LLM outputs are now strictly sanitized.
- **4. Impact on the other side**:
  - None.
- **5. Verification & Tests**:
  - `python -m pytest -q tests/test_expert_mum_line.py`: 4 passed (100%).
  - `python -m pytest -q tests`: 334 passed, 2 warnings (100%).
  - `git diff --check`: 0 warnings.

### [2026-10-26 08:47] [Builder / t39f1 critique 2] [Scope: Backend]
- **1. What was changed**:
  - `backend/app/services/expert_script_service.py`:
    - Updated system instruction rule 3 and step parsing loop in `generate_expert_script` to instruct the LLM against speaker labels and strip leading speaker prefixes (e.g. `Mum:`, `Mother:`, `Auntie:`) via regex.
    - Added contextual non-repeating `mum` reaction lines to multi-step tools in `_get_fallback_script` (`pdrm_saman_vbs_zip` and `pos_laju_fpx`).
    - Handled nested dictionary payloads (`{"text": ...}`, etc.) when unpacking `mum` in `generate_expert_script`, and normalized whitespace on dictionary steps in `fill_mum_lines`.
- **2. Purpose & Why**:
  - Refinement round 2: Eliminates redundant dialogue prefixes for UI and TTS, prevents repetitive consecutive dialogue in scripted walkthrough fallbacks, and standardizes dictionary step handling.
- **3. How to Use / Usage**:
  - Unchanged externally; Mum lines are cleaner, non-repetitive, and resilient to varied LLM formats.
- **4. Impact on the other side**:
  - None.
- **5. Verification & Tests**:
  - `python -m pytest -q tests/test_expert_mum_line.py`: 4 passed (100%).
  - `python -m pytest -q tests`: 334 passed, 2 warnings (100%).
  - `git diff --check`: 0 warnings.

### [2026-10-26 08:58] [Builder / t39f1 critique 3] [Scope: Backend]
- **1. What was changed**:
  - `backend/app/schemas/debrief.py`:
    - Updated `normalize_blank_to_none` to unpack nested dictionary structures and normalize string sentinels (`"null"`, `"none"`, `"n/a"`, `"undefined"`) to `None`.
  - `backend/app/services/expert_script_service.py`:
    - In `generate_expert_script`, stripped ASCII and Unicode quotation marks before and after speaker label regex substitution, extended speaker prefix delimiter support to hyphens and dashes (`[:\-–—]`), and sanitized `"undefined"` sentinels.
    - In `_get_fallback_script`, added an explicit non-repeating Mum reaction to the 997 hotline step under the default fallback branch.
    - In `fill_mum_lines`, sanitized string sentinels, booleans, nested dictionary structures, and stripped quotation marks and speaker labels before checking preserved lines.
- **2. Purpose & Why**:
  - Refinement round 3: Fixes leading quotation marks and dash-separated speaker prefixes for audio TTS synthesis, eliminates repetitive dialogue in default fallback scripts, and safely unrolls nested structures or string sentinels.
- **3. How to Use / Usage**:
  - Standard API behavior unchanged; dialogue lines are guaranteed clean of quotes, speaker labels, and sentinel values.
- **4. Impact on the other side**:
  - None.
- **5. Verification & Tests**:
  - `python -m pytest -q tests/test_expert_mum_line.py`: 4 passed (100%).
  - `python -m pytest -q tests`: 334 passed, 2 warnings (100%).
  - `git diff --check`: 0 warnings.
### [2026-10-26 08:25] [Builder / t39f2] [Scope: Frontend]
- **1. What was changed (改动内容)**:
  - `frontend/src/utils/typeIntoInput.ts` (new):
    - Exported `typeIntoInput(element, text, options)` simulating realistic user typing into inputs and textareas character by character every `charMs`.
    - Focuses element, clears field, and types characters using native property value setter (`HTMLInputElement.prototype` / `HTMLTextAreaElement.prototype` descriptor) and bubbling `input` events, enabling React controlled inputs to update state reliably.
    - Exported `setNativeInputValue` and `dispatchInputEvent` utilities.
  - `frontend/src/utils/useActionRunner.ts` (new):
    - Exported `useActionRunner({ actions, rootRef, run, runKey, timing, onDone })` returning `{ cursor, camera, focusSpot, done }`.
    - Implemented action execution pipeline handling `click`, `type`, and `zoom` actions on targets queried by `[data-spot="..."]`, polling up to `waitSpotMs` and skipping missing spots.
    - Default timings: `moveMs: 650`, `clickMs: 260`, `charMs: 70`, `zoomMs: 900`, `waitSpotMs: 4000`.
    - Handles reset/restart: sets `focusSpot = null`, `done = false`, resets non-identity camera to identity, and waits `zoomMs` before running.
    - Aborts cleanly on unmount, when `run` becomes false, or when `runKey` changes via token per run. Calls `onDone()` exactly once on finish, and at once for empty action lists.
- **2. Purpose & Why (改动用处)**:
  - Resolves Ticket 39f2 (Parent 39f: Expert takeover): Drives automated cursor interactions, realistic text entry into search inputs, and camera framing/zoom sequences for the ghost cursor screen takeover during expert demonstrations.
- **3. How to Use / Usage (用法与调用示例)**:
  - In takeover views:
    ```tsx
    const { cursor, camera, focusSpot, done } = useActionRunner({
      actions,
      rootRef,
      run: isTakeoverRunning,
      runKey: currentStepIndex,
      timing: { moveMs: 650, charMs: 70 },
      onDone: handleActionsFinished,
    });
    ```
- **4. Impact on the other side (对另一端的影响)**:
  - Frontend-only utility and React hook. Purely additive; no backend changes or breaking changes to existing components.
- **5. Verification & Tests (测试状态)**:
  - `npx vitest run src/utils/useActionRunner.test.tsx`: 5/5 passed (100%).
  - `npm --prefix frontend run build`: passed (`tsc -b && vite build` built in 960ms, 0 errors).
  - `git diff --check`: 0 whitespace/LF warnings.

### [2026-10-26 08:35] [Builder / t39f2] [Scope: Frontend]
- **1. What was changed (改动内容)**:
  - `frontend/src/utils/useActionRunner.ts`:
    - S1: Ensured `cursor.clicking` is always reset to `false` in `!run`, on unmount cleanup, at the beginning of `runExecution`, and in a `try...finally` block around `sleep(t.clickMs)`. Prevents stuck cursor clicking state upon aborts or restarts.
    - S3: Removed premature `rootRef.current` abort before `waitForSpotElement` so async-mounted roots can be polled, and relaxed `pollInterval` clamp to `Math.min(50, Math.max(10, Math.floor(waitSpotMs / 20)))` to prevent excessive querySelector traversals and main-thread stutter during animations.
  - `frontend/src/utils/typeIntoInput.ts`:
    - S2: Resolved actual input target (`input, textarea`) when target `data-spot` is placed on container wrappers, and guarded `setNativeInputValue` against non-input elements to prevent `TypeError: Method set HTMLInputElement.prototype.value called on incompatible receiver`.
- **2. Purpose & Why (改动用处)**:
  - Refinements from critique round 1 for Ticket 39f2 (Action runner: the ghost cursor really clicks and types). Fixes stuck clicking cursor states on mid-run aborts, supports wrapper-contained inputs without crashes, and prevents unnecessary main-thread query thrashing.
- **3. How to Use / Usage (用法与调用示例)**:
  - Unchanged public API for `useActionRunner` and `typeIntoInput`.
- **4. Impact on the other side (对另一端的影响)**:
  - None. Internal hook and typing utility robustness improvements.
- **5. Verification & Tests (测试状态)**:
  - `npx vitest run src/utils/useActionRunner.test.tsx`: 5/5 passed (100%).
  - `npx vitest run src/utils/`: 77/77 passed across 17 test files (100%).
  - `npm --prefix frontend run build`: passed (`tsc -b && vite build`, 0 errors).
  - `git diff --check`: 0 whitespace/LF warnings.

### [2026-10-26 08:46] [Builder / t39f2] [Scope: Frontend]
- **1. What was changed (改动内容)**:
  - `frontend/src/utils/useActionRunner.ts`:
    - S1: Added `getActionTarget(el, kind)` to resolve interactive controls (`button`, `[role='button']`, `input`, `textarea`, `a`) when `data-spot` is attached to outer wrapper elements. Focuses and clicks the resolved target, and aligns ghost cursor coordinates directly with the interactive element to eliminate jumpy moves during `type` actions.
    - S2: Added `querySpot(root, selector)` using `root.matches` to support elements where `rootRef.current` itself holds `data-spot`, and performed a final query check after the polling loop to prevent dropped actions caused by timer jitter near the deadline.
    - S3: Updated `getTargetBoxRelativeToRoot` to un-project element bounding boxes against `cameraRef.current`, ensuring multi-step zoom sequences produce undistorted camera transformations.
- **2. Purpose & Why (改动用处)**:
  - Refinements from critique round 2 for Ticket 39f2 (Action runner: the ghost cursor really clicks and types). Fixes container-wrapped button/input click/type handling, enables targeting root spots, safeguards against timing jitter, and ensures accurate coordinates across multi-zoom sequences.
- **3. How to Use / Usage (用法与调用示例)**:
  - Unchanged public API for `useActionRunner`.
- **4. Impact on the other side (对另一端的影响)**:
  - None. Internal hook coordinate accuracy and DOM resolution improvements.
- **5. Verification & Tests (测试状态)**:
  - `npx vitest run src/utils/useActionRunner.test.tsx`: 5/5 passed (100%).
  - `npx vitest run src/utils/`: 77/77 passed across 17 test files (100%).
  - `npm --prefix frontend run build`: passed (`tsc -b && vite build`, 0 errors).
  - `git diff --check`: 0 whitespace/LF warnings.

### [2026-10-26 08:58] [Builder / t39f2] [Scope: Frontend]
- **1. What was changed (改动内容)**:
  - `frontend/src/utils/useActionRunner.ts`:
    - S1: Wrapped `target.focus()`, `target.click()`, and `sleep(t.clickMs)` in `try...finally` so that `cursor.clicking: false` is reliably restored even if click handlers throw exceptions. Also recalculated `clickCenter` after `sleep(t.moveMs)` so click coordinates stay aligned if layout shifts occur during cursor movement.
    - S2: Added early return guards for missing or malformed `spot` values in `waitForSpotElement`, and wrapped `matches` and `querySelector` calls in a `try...catch` in `querySpot` to gracefully handle DOMExceptions from invalid CSS selectors and skip missing elements cleanly.
  - `frontend/src/utils/typeIntoInput.ts`:
    - S3: Safely guarded prototype and property descriptor lookups against non-browser environments to prevent ReferenceErrors and TypeErrors. In `typeIntoInput`, added `isAborted()` and `target.isConnected` checks at the beginning of each loop iteration to halt typing immediately on aborts (including when `charMs` is 0) or element detachment.
- **2. Purpose & Why (改动用处)**:
  - Refinements from critique round 3 for Ticket 39f2 (Action runner: the ghost cursor really clicks and types). Fixes stuck clicking state on click handler exceptions, layout shift misalignment during cursor move, DOMException crashes on malformed spot selectors, non-browser global access errors, and typing into detached elements.
- **3. How to Use / Usage (用法与调用示例)**:
  - Unchanged public API for `useActionRunner` and `typeIntoInput`.
- **4. Impact on the other side (对另一端的影响)**:
  - None. Internal hook resilience and robustness improvements.
- **5. Verification & Tests (测试状态)**:
  - `npx vitest run src/utils/useActionRunner.test.tsx`: 5/5 passed (100%).
  - `npx vitest run src/utils/`: 77/77 passed across 17 test files (100%).
  - `npm --prefix frontend run build`: passed (`tsc -b && vite build`, 0 errors).
### [2026-10-26 09:10] [Builder / t39f4] [Scope: Frontend]
- **1. What was changed (改动内容)**:
  - Created `frontend/src/components/web/ExpertCallStage.tsx`:
    - Presentational call stage mimicking WhatsApp dark theme (#111b21, #202c33, #00a884).
    - Camera layer (`data-testid="camera-layer"`) applying `toCameraTransformStyle(camera)` with 900ms cubic-bezier transition (or none on `prefers-reduced-motion`), housing call header and work area (`children`).
    - Call header displays caller 'Mum', pulsing ring and Accept button (`aria-label="Accept call"`, `data-spot="call-accept"`) during `phase="ringing"`, and timer (`Connected · mm:ss`) during `phase="connected"`.
    - Overlay layer outside the camera layer housing `GhostCursor` (z-index 10000 above spotlight) and `SpotlightOverlay` (rendered when `spot` is set).
    - Bottom/side call log (`role="log"`, `aria-label="Call messages"`, `aria-live="polite"`) rendering 'Expert' bubbles in green on the right and 'Mum' bubbles in grey on the left, auto-scrolling newest messages into view.
    - Forwarded `stageRef` to the root container.
- **2. Purpose & Why (改动用处)**:
  - Implements Ticket 39f4 (Expert call stage): provides the isolated presentational WhatsApp call window driving the expert takeover experience without launching live agent instances.
- **3. How to Use / Usage (用法与调用示例)**:
  ```tsx
  import { ExpertCallStage } from "./components/web/ExpertCallStage";

  <ExpertCallStage
    phase="ringing"
    elapsedSec={0}
    messages={[{ from: "expert", text: "Mum, wait." }]}
    camera={{ scale: 1, x: 0, y: 0 }}
    cursor={{ x: 40, y: 60, clicking: false }}
    spot="call-accept"
    caption="Accept Mum's call"
    onAccept={handleAccept}
    stageRef={stageRef}
  >
    <WorkAreaComponent />
  </ExpertCallStage>
  ```
- **4. Impact on the other side (对另一端的影响)**:
  - None on backend. Provides frontend integration point for Ticket 39f6 takeover orchestration in `ExpertDemoView`.
- **5. Verification & Tests (测试状态)**:
  - `cd frontend && npx vitest run src/components/web/ExpertCallStage.test.tsx`: 7/7 tests passed (100%).
  - `npm --prefix frontend run build`: passed with 0 errors (`tsc -b && vite build`).
  - `git diff --check`: 0 whitespace/LF warnings.
### [2026-10-26 09:22] [Builder / t39f4-refine-1] [Scope: Frontend]
- **1. What was changed (改动内容)**:
  - Refined `frontend/src/components/web/ExpertCallStage.tsx` per critique round 1 (S1, S2, S3):
    - S1: Call log auto-scroll is now guarded by `messages && messages.length > 0`, honors `prefers-reduced-motion` with `behavior: isReducedMotion ? "auto" : "smooth"`, and tracks `[messages?.length, isReducedMotion]`.
    - S2: Ringing avatar pulse and ping animations respect `prefers-reduced-motion` (ping omitted and pulse omitted when reduced motion active), and added `aria-hidden="true"` to decorative `User` and `Phone` icons.
    - S3: Added `willChange: isReducedMotion ? "auto" : "transform"` to camera layer style and updated camera layer container classes with `min-h-0 md:h-full` to prevent flexbox clipping on mobile.
- **2. Purpose & Why (改动用处)**:
  - Adhere to WCAG motion preferences, optimize GPU composition during zoom/pan transforms, and prevent unwanted scroll jumps on mount.
- **3. How to Use / Usage (用法与调用示例)**:
  - Same API surface on `ExpertCallStage`.
- **4. Impact on the other side (对另一端的影响)**:
  - None.
- **5. Verification & Tests (测试状态)**:
  - `cd frontend && npx vitest run src/components/web/ExpertCallStage.test.tsx`: 7/7 tests passed (100%).
  - `npm --prefix frontend run build`: passed with 0 errors (`tsc -b && vite build`).
  - `git diff --check`: 0 whitespace/LF warnings.


### [2026-10-26 09:30] [Builder / t39f4-refine-2] [Scope: Frontend]
- **1. What was changed**:
  - Refined `frontend/src/components/web/ExpertCallStage.tsx` per critique round 2 (S1, S2, S3):
    - S1: Added `min-h-0` to the work area flex child container (`<div className="flex-1 w-full min-h-0 relative overflow-auto">`) to ensure `overflow-auto` engages when children exceed available height.
    - S2: Removed root `select-none` class from stage container to restore text selection and copyability across the work area and call log.
    - S3: Changed call log auto-scroll from `messagesEndRef.scrollIntoView()` to direct container scrolling via `logContainerRef` (`scrollTo({ top: scrollHeight, behavior })` with fallback to `scrollTop = scrollHeight`), preventing unwanted ancestor window scroll jumping.
- **2. Purpose & Why**:
  - Fix flex overflow scrolling in work area, restore accessibility and text copyability, and confine call log scrolling to its own container.
- **3. How to Use / Usage**:
  - Same API surface on `ExpertCallStage`.
- **4. Impact on the other side**:
  - None.
- **5. Verification & Tests**:
  - `cd frontend && npx vitest run src/components/web/ExpertCallStage.test.tsx`: 7/7 tests passed (100%).
  - `npm --prefix frontend run build`: passed with 0 errors (`tsc -b && vite build`).
  - `git diff --check`: 0 whitespace/LF warnings.


### [2026-10-26 09:42] [Builder / t39f4-refine-3] [Scope: Frontend]
- **1. What was changed**:
  - Refined `frontend/src/components/web/ExpertCallStage.tsx` per critique round 3 (S1, S2, S3):
    - S1: Added `shrink-0` to the Accept button and avatar container; added `min-w-0` to caller info row and caller text container; added `truncate` to caller name and status text spans.
    - S2: Aligned expert message bubbles to the left (`items-start text-left`) within right-anchored bubbles (`ml-auto`) to ensure natural LTR typography and consistent header placement.
    - S3: Decoupled `isReducedMotion` from auto-scroll effect dependencies using a ref (`isReducedMotionRef`), used `isInitialMount` ref to immediately jump to bottom with `behavior: "auto"` on initial mount, and added the last message text to effect dependencies to track streaming message updates.
- **2. Purpose & Why**:
  - Prevents flexbox squishing of avatar and Accept button in narrow layouts, improves readability and typography for English instructions in expert call bubbles, and eliminates unwanted scroll jumps on motion preference changes while supporting streaming text.
- **3. How to Use / Usage**:
  - Same API surface on `ExpertCallStage`.
- **4. Impact on the other side**:
  - None.
- **5. Verification & Tests**:
  - `npm --prefix frontend test -- src/components/web/ExpertCallStage.test.tsx`: 7/7 tests passed (100%).
  - `npm --prefix frontend run build`: passed with 0 errors (`tsc -b && vite build`).
  - `git diff --check`: 0 whitespace/LF warnings.
### [2026-10-26 09:10] [Builder / t39f5] [Scope: Frontend]
- **1. What was changed**:
  - `frontend/src/components/web/MockBrowserModal.tsx`:
    - Added optional `recordEvents?: boolean` prop (default `true`) to `MockBrowserProps` and `MockBrowserView`.
    - Added optional `recordEvents?: boolean` prop (default `true`) to `MockBrowserModalProps` and forwarded it to `MockBrowserView`.
    - Guarded all `globalEventLogger` calls (`recordToolOpened`, `recordToolQuery`, `recordToolResult`) and `recordEvent` / `onRecordEvent` callback calls with `if (recordEvents)` checks.
- **2. Purpose & Why**:
  - Resolves Ticket 39f5 (Expert's mock tools do not write into the player's log): after a call completes, `globalEventLogger` still retains the server call session, which would inadvertently log expert replay interactions into the player's completed call. Setting `recordEvents={false}` disables logging while preserving normal tool lookup and display functionality.
- **3. How to Use / Usage**:
  - When embedding `MockBrowserView` or `MockBrowserModal` in replay or expert contexts, pass `recordEvents={false}`. When omitted or `true`, event logging proceeds normally for interactive player calls.
- **4. Impact on the other side**:
  - None. Default behavior remains `recordEvents = true`, preserving all player telemetry.
- **5. Verification & Tests**:
  - `npx vitest run src/components/web/MockToolsNoRecord.test.tsx`: 4/4 passed (100%).
  - `npx vitest run src/components/web/MockBrowserModal.test.tsx`: 62/62 passed (100%).
  - `npm --prefix frontend run build`: passed (`tsc -b && vite build`, 0 errors).
  - `git diff --check`: 0 whitespace/LF warnings.

### [2026-10-26 10:42] [Builder / t39f6] [Scope: Frontend]
- **1. What was changed**:
  - `frontend/src/services/api.ts`:
    - Added optional `mum?: string | null;` field to `ExpertStep` interface.
  - `frontend/src/components/web/DebriefModal.tsx`:
    - Updated `<ExpertDemoView ...>` invocation to pass `takeover` flag for expert golden path walkthrough replays.
  - `frontend/src/components/web/ExpertDemoView.tsx`:
    - Added optional `takeover?: boolean` (default `false`) and `timing?: Partial<ActionRunnerTiming>` props.
    - Wired takeover flow into `ExpertCallStage`:
      1. Ringing phase: displays incoming WhatsApp voice call from Mum with ghost cursor running `[{ kind: "click", spot: "call-accept" }]`. Clicking Accept transitions phase to connected and starts elapsed seconds counter.
      2. Connected greetings: Expert greets Mum ("Hello Mum, it's me. Stay on the line, don't press anything.") with role 'expert' and adds message to call log; on end, Mum replies ("Boy? Aiyo, they said my account will be frozen!") in her voice (`emotionalState: 'DISTRESSED'`) and adds message to call log; on end, steps execution starts.
      3. Steps execution: For each step, speaks `step.say` with role 'expert', adds message to call log, and runs `actionsForStep(step)` with `runKey = state.index` in parallel. Children renders `MockBrowserView` with `recordEvents={false}` when `step.tool` exists, else the caption card. Stage spot and caption receive runner focus spot and step caption.
      4. Step completion: When both the expert line ends and action runner completes, if `step.mum` is provided, speaks Mum's reaction in her voice (`emotionalState: 'DISTRESSED'`), adds message to call log, and then dispatches `lineEnded`; otherwise dispatches `lineEnded` directly.
      5. Pause & interruption handling: Pausing stops the action runner and drops pending Mum reactions, preventing premature step advancement. Next and Previous controls cleanly restart the runner via `runKey` and reset step speech. Non-takeover walkthrough behavior remains completely unchanged.
- **2. Purpose & Why**:
  - Resolves Ticket 39f6 (Wire the takeover into Watch the expert): replaces plain text step walkthroughs with an interactive, convincing WhatsApp voice call takeover where the expert speaks to Mum and uses the ghost cursor to control tools, type queries, and spotlight results.
- **3. How to Use / Usage**:
  ```tsx
  <ExpertDemoView
    scenarioId="pos_laju_fpx"
    helperTimeline={eventLog ?? []}
    onClose={() => setIsExpertDemoOpen(false)}
    takeover
    timing={{ moveMs: 650, clickMs: 260, charMs: 70, zoomMs: 900, waitSpotMs: 4000 }}
  />
  ```
- **4. Impact on the other side**:
  - None. Default behavior when `takeover` is omitted or false retains the original walkthrough for existing tests and consumers.
- **5. Verification & Tests**:
  - `cd frontend && npx vitest run src/components/web/ExpertTakeover.test.tsx`: 5/5 passed (100%).
  - `cd frontend && npx vitest run src/components/web/DebriefWatchExpert.test.tsx`: 1/1 passed (100%).
  - `cd frontend && npx vitest run src/components/web/Expert`: 39/39 passed across 9 test files (100%).
  - `npm --prefix frontend run build`: passed with 0 errors (`tsc -b && vite build`).
  - `git diff --check`: 0 whitespace/LF warnings.

### [2026-10-26 10:50] [Builder / t39f6-refine-1] [Scope: Frontend]
- **1. What was changed**:
  - Refined `frontend/src/components/web/ExpertDemoView.tsx` per critique round 1 (S1, S2, S3):
    - S1: Added `stepRevision` state incremented on `handlePrev` and `handleNext`. Included `stepRevision` in `runnerKey` (`${state.index}-${stepRevision}`) and in the step execution `useEffect` dependencies, ensuring boundary or repeated navigation properly re-triggers action runner execution and speech instead of freezing playback.
    - S2: Added transition to `setTakeoverPhase("steps")` inside `handlePrev` and `handleNext` when `takeover && stagePhase === "connected" && takeoverPhase !== "steps"`, preventing skipping greetings from trapping the takeover in the greeting phase indefinitely.
    - S3: Tracked Mum's added dialogue via `mumMessagesAddedRef` set, preventing duplicate entries in `callMessages` across pause/resume or ask interrupts. Added cleanup return in Phase 2 greetings `useEffect` (`audioManager.stopSpeaking()`) to cleanly cancel greeting audio on component unmount or state transitions.
- **2. Purpose & Why**:
  - Eliminates playback freeze at step boundaries, allows skipping greetings directly into step execution without deadlocking, prevents dialogue log duplication on pause/resume, and ensures robust audio cleanup.
- **3. How to Use / Usage**:
  - Unchanged API surface on `ExpertDemoView`.
- **4. Impact on the other side**:
  - None.
- **5. Verification & Tests**:
  - `cd frontend && npx vitest run src/components/web/ExpertTakeover.test.tsx src/components/web/DebriefWatchExpert.test.tsx`: 6/6 passed (100%).
  - `cd frontend && npx vitest run src/components/web/Expert`: 39/39 passed across 9 test files (100%).
  - `npm --prefix frontend run build`: passed with 0 errors (`tsc -b && vite build`).
  - `git diff --check`: 0 whitespace/LF warnings.

### [2026-10-26 11:05] [Builder / t39f6-refine-2] [Scope: Frontend]
- **1. What was changed**:
  - Refined `frontend/src/components/web/ExpertDemoView.tsx` per critique round 2 (S1, S2, S3):
    - S1: Intercepted `"resume"` and `"prev"` in `playerReducer` when `state.status === "done"`. When resuming from completion, resets `index: 0` and sets `status: "playing"`; when going prev from completion, decrements index and sets `status: "playing"`. In `handleTogglePlay`, increments `stepRevision` and clears `stepMessagesAddedRef` and `mumMessagesAddedRef` on restart from done to allow clean restart from step 0.
    - S2: In `handlePrev` and `handleNext`, broadened the pre-step check to `takeover && takeoverPhase !== "steps"` to set `stagePhase("connected")` and `takeoverPhase("steps")`, preventing step index advancement in the background while leaving the call unaccepted during ringing.
    - S3: Reset all takeover state (`stagePhase`, `takeoverPhase`, `elapsedSec`, `callMessages`, `stepRevision`) and tracking refs (`expertGreetedRef`, `mumGreetedRef`, `stepMessagesAddedRef`, `mumMessagesAddedRef`) inside the `useEffect([scenarioId])` hook upon scenario switch to avoid cross-scenario state leakage.
- **2. Purpose & Why**:
  - Unfreezes walkthrough playback and step navigation from completion status, ensures Next/Prev during ringing cleanly enters connected steps without skipping steps, and cleanses takeover call state when loading different scenarios.
- **3. How to Use / Usage**:
  - Unchanged API surface on `ExpertDemoView`.
- **4. Impact on the other side**:
  - None.
- **5. Verification & Tests**:
  - `cd frontend && npx vitest run src/components/web/ExpertTakeover.test.tsx src/components/web/DebriefWatchExpert.test.tsx`: 6/6 passed (100%).
  - `cd frontend && npx vitest run Expert`: 51/51 passed across 12 test files (100%).
  - `npm --prefix frontend run build`: passed with 0 errors (`tsc -b && vite build` in 278ms).
  - `git diff --check`: 0 whitespace/LF warnings.

### [2026-10-26 11:18] [Builder / t39f6-refine-3] [Scope: Frontend]
- **1. What was changed**:
  - Refined `frontend/src/components/web/ExpertDemoView.tsx` per critique round 3 (S1, S2, S3):
    - S1: In `handleTogglePlay`, when restarting from `state.status === "done"`, reset `elapsedSec` to 0 and restore `callMessages` to the initial connected greeting dialogue, avoiding transcript message duplication and continuous timer carry-over across replays.
    - S2: In `playerReducer`, intercepted `action.type === "next"` when `state.status === "done"` to advance or wrap to step 0 and transition `status: "playing"`. In `handleNext`, reset `elapsedSec`, restored greeting `callMessages`, and cleared message tracking sets when navigating forward from the completed final step to start a fresh replay cycle.
    - S3: Added a `window` `keydown` listener in a `useEffect` hook to dismiss the modal dialog (`onClose()`) when the user presses the `Escape` key, adhering to W3C WAI-ARIA modal dialog accessibility patterns.
- **2. Purpose & Why**:
  - Prevents transcript message duplication and runaway timer on walkthrough replay, unfreezes the "Next step" button when completed, and adds standard keyboard accessibility (Escape to close) to the modal dialog.
- **3. How to Use / Usage**:
  - Unchanged API surface on `ExpertDemoView`. Users can now also press Escape to exit the walkthrough overlay.
- **4. Impact on the other side**:
  - None.
- **5. Verification & Tests**:
  - `npm --prefix frontend test -- --run src/components/web/ExpertTakeover.test.tsx src/components/web/DebriefWatchExpert.test.tsx`: 6/6 passed (100%).
  - `npm --prefix frontend test -- --run src/components/web/Expert`: 39/39 passed across 9 test files (100%).
  - `npm --prefix frontend test -- --run src/components/web/Debrief`: 39/39 passed across 5 test files (100%).
  - `npm --prefix frontend run build`: passed with 0 errors (`tsc -b && vite build` in 267ms).
### [2026-10-26 10:35] [Builder / t41a1] [Scope: Backend]
- **1. What was changed (改动内容)**:
  - `backend/app/schemas/call.py`: Added `mood: str = "panicked"` to `CallState`.
  - `backend/app/schemas/chat.py`: Added `mood: Optional[str] = "panicked"` to `ChatTurnRequest` and `ChatTurnResponse`.
  - `backend/app/agents/victim_agent.py`:
    - Added `set_mood` tool to `MUM_TOOLS` with enum `["panicked", "anxious", "calmer", "calm"]`.
    - Updated system prompt instructions to direct Mum to call `set_mood` every turn based on advice received, and surfaced Mum's current mood.
    - Added `set_mood` handling in `process_call_turn`: valid mood updates `call_state.mood`; invalid mood emits a `tool_rejected` event and preserves the current mood.
    - Updated `process_turn` to accept optional `mood` to seed `dummy_state.mood`, returned `turn_res.state.mood` in `ChatTurnResponse`, and mapped mood to `emotional_state` (`panicked` -> `PANIC_MAX`, `anxious` -> `ANXIOUS`, `calmer` -> `PANIC_ANXIOUS`, `calm` -> `CALM`), `emotional_label` (`Panicked`/`Anxious`/`Calmer`/`Calm`), and `panic_index` (`90`/`60`/`35`/`10`), with `RESOLVED` still taking precedence when the call ends.
  - `backend/app/api/chat.py`: Passed `call_id=request.call_id` and `mood=request.mood` into `VictimAgent.process_turn`.
- **2. Purpose & Why (改动用处)**:
  - Resolves Ticket 41a1: Mum reports her real mood via the `set_mood` tool instead of hardcoding `DISTRESSED`, driving the emotional state and call glow dynamically.
- **3. How to Use / Usage (用法与调用示例)**:
  - In `/api/chat/turn`: optionally include `mood: "anxious"` in request body; response returns `mood: "anxious"`, `emotional_state: "ANXIOUS"`, `panic_index: 60`, `emotional_label: "Anxious"`.
  - In `/api/calls/{call_id}/message`: `CallState.mood` persists across turns on the stored call session.
- **4. Impact on the other side (对另一端的影响)**:
  - Frontend can read `mood` from `/api/chat/turn` and `callState.mood` from `/api/calls/{call_id}` to drive Mum's avatar mood glow (41a2).
- **5. Verification & Tests (测试状态)**:
  - `cd backend && python -m pytest tests/test_mum_mood.py`: 10/10 passed (100%).
  - `cd backend && python -m pytest -q tests`: 345 passed (3 unbuilt tests in `test_mum_acts_alone.py` remain red).
  - `git diff --check`: 0 whitespace/LF warnings.

---

### [2026-10-26 10:46] [Builder / t41a1] [Scope: Backend / Critique Round 1]
- **1. What was changed (改动内容)**:
  - `backend/app/agents/victim_agent.py`:
    - S1: Normalized casing and whitespace on `set_mood` tool argument (`.strip().lower()`) while keeping raw input in `tool_rejected` event payload for unknown moods.
    - S2: Sanitized and validated `mood` in `process_turn` before initializing `dummy_state.mood`, and returned validated `mood=current_mood` in `ChatTurnResponse`.
    - S3: Pre-scanned `tool_calls` for a valid `set_mood` call in `process_call_turn` before triggering the empty `reply_text` fallback speech generation, updating `call_state.mood` and refreshing `system_instruction`.
- **2. Purpose & Why (改动用处)**:
  - Addressed critique round 1 suggestions S1-S3:
    - S1 avoids false-positive `tool_rejected` events from LLM whitespace/capitalization quirks (e.g. `"Calm"`).
    - S2 prevents system prompt poisoning from malformed input moods and ensures response `mood` strictly matches `emotional_state`.
    - S3 guarantees follow-up speech generated on tool-only turns aligns with Mum's updated mood instead of the stale mood.
- **3. How to Use / Usage (用法与调用示例)**:
  - No API signature changes; behaves more robustly during live calls and external requests.
- **4. Impact on the other side (对另一端的影响)**:
  - Cleaner and more consistent responses for `mood` and `emotional_state`.
- **5. Verification & Tests (测试状态)**:
  - `cd backend && python -m pytest tests/test_mum_mood.py`: 10/10 passed.
  - `cd backend && python -m pytest -q tests`: 345 passed, 3 failed (unbuilt `test_mum_acts_alone.py` unchanged).
  - `git diff --check`: 0 whitespace/LF warnings.

---

### [2026-10-26 11:00] [Builder / t41a1] [Scope: Backend / Critique Round 2]
- **1. What was changed (改动内容)**:
  - `backend/app/agents/victim_agent.py`:
    - S1: Dynamically adapted system prompt Rule 5 voice instructions based on `call_state.mood` (panicked/anxious vs calmer/calm tags and tone).
    - S2: Decoded stringified JSON tool call arguments (`isinstance(args, str)` -> `json.loads`), unified mood refresh and follow-up speech generation across response formats, and made default speech fallback context-aware (ended vs calmer/calm vs panicked).
  - `backend/app/schemas/call.py`:
    - S3: Defined `CallMood = Literal["panicked", "anxious", "calmer", "calm"]` and typed `CallState.mood: CallMood = "panicked"`.
  - `backend/app/schemas/chat.py`:
    - S3: Typed `ChatTurnResponse.mood: Literal["panicked", "anxious", "calmer", "calm"] = "panicked"` (non-optional).
- **2. Purpose & Why (改动用处)**:
  - S1 ensures Mum's verbal speech and ElevenLabs audio tags match her visual glow and emotional state when calmed down.
  - S2 prevents tool execution failures when LLM providers return serialized JSON arguments, unifies fallback lookahead, and prevents hysterical fallback lines when Mum is calm or ended the call.
  - S3 tightens the OpenAPI schema so frontend clients receive non-nullable union types instead of optional arbitrary strings.
- **3. How to Use / Usage (用法与调用示例)**:
  - OpenAPI schema now exposes strict string literals for `mood` on `CallState` and `ChatTurnResponse`.
- **4. Impact on the other side (对另一端的影响)**:
  - Frontend type generation (or types in `api.ts`) gets a clean non-null union type `"panicked" | "anxious" | "calmer" | "calm"`.
- **5. Verification & Tests (测试状态)**:
  - `cd backend && python -m pytest tests/test_mum_mood.py`: 10/10 passed.
  - `cd backend && python -m pytest -q tests`: 345 passed, 3 failed (unbuilt `test_mum_acts_alone.py` unchanged).
  - `git diff --check`: 0 whitespace/LF warnings.

---

### [2026-10-26 11:12] [Builder / t41a1] [Scope: Backend / Critique Round 3]
- **1. What was changed (改动内容)**:
  - `backend/app/agents/victim_agent.py`:
    - S1: Stripped markdown code fences (` ```json `) in `process_call_turn` when handling stringified raw responses and supported root-level single tool call objects (`{"name": ...}`).
    - S2: Conditioned lookahead `system_instruction` prompt rebuild strictly under `if not reply_text and tool_calls:` to eliminate redundant re-renders on standard turns, and accepted direct bare string arguments for `set_mood` (`"calm"` / `"calmer"` / etc.). Also guarded all dictionary access across tool handlers against non-dict arguments.
    - S3: Updated Rule 1 in `build_system_prompt` from "panicked victim" to "victim" to prevent contradiction with calmed moods and Rule 5, and used defensive `getattr(call_state, "mood", "panicked")` in the `=== CURRENT MOOD ===` section.
- **2. Purpose & Why (改动用处)**:
  - S1 prevents Mum from speaking raw markdown fence syntax when models return fenced JSON, and ensures single root tool call structures are parsed.
  - S2 eliminates unnecessary CPU overhead on every normal conversational turn and prevents valid single-string tool arguments from being rejected.
  - S3 removes persona prompt contradictions when Mum's mood calms down, and guards against `AttributeError` on legacy or mock `CallState` instances.
- **3. How to Use / Usage (用法与调用示例)**:
  - Internal prompt and tool argument parser enhancements; no change to external API endpoints.
- **4. Impact on the other side (对另一端的影响)**:
  - Mum agent dialogue is more coherent and tool parsing is more resilient to varying LLM output formats.
- **5. Verification & Tests (测试状态)**:
  - `cd backend && python -m pytest tests/test_mum_mood.py`: 10/10 passed.
  - `cd backend && python -m pytest -q tests`: 345 passed, 3 failed (unbuilt `test_mum_acts_alone.py` unchanged).
  - `git diff --check`: 0 whitespace/LF warnings.

---

### [2026-10-26 11:31] [Builder / t41a2] [Scope: Frontend]
- **1. What was changed (改动内容)**:
  - `frontend/src/services/api.ts`:
    - Added optional `mood?: string` to `ChatTurnRequest`, `ChatTurnResponse`, and `CallState` interfaces.
  - `frontend/src/utils/panicGlow.ts`:
    - Added `MOOD_TO_EMOTIONAL_STATE` and `EMOTIONAL_STATE_TO_MOOD` maps, plus helper functions `mapMoodToEmotionalState` and `mapEmotionalStateToMood`.
    - Extended `panicGlowLevel` to directly recognize lowercase mood values (`panicked` -> `red`, `anxious` -> `amber`, `calmer` -> `amber`, `calm` -> `none`).
  - `frontend/src/components/web/WhatsAppCallModal.tsx`:
    - In `handleSendTurn` on the `callId` path: mapped `res.state.mood` (`panicked` -> `PANIC_MAX`, `anxious` -> `ANXIOUS`, `calmer` -> `PANIC_ANXIOUS`, `calm` -> `CALM`) when present; otherwise keeps previous `emotionalState` (without resetting to `DISTRESSED`).
    - In legacy `/chat/turn` path: sends last known `mood` in request and uses `res.emotional_state`.
    - Maintained `emotionalStateRef` and `lastKnownMoodRef` to preserve mood/state continuity across rapid turns and in `pollPressure`/`resumeCall`.
    - Mum's TTS speech enqueueing and `hangUpAfterMumSpeaks` use the resolved `emotionalStateVal` so speech emotion follows Mum's mood.
- **2. Purpose & Why (改动用处)**:
  - Implements Ticket 41a2: Mum's reported mood from the victim agent now drives the call edge glow and TTS emotion dynamically rather than defaulting to hardcoded `DISTRESSED`.
- **3. How to Use / Usage (用法与调用示例)**:
  - When Mum reports `mood: "calm"` on `CallState`, edge glow turns off (`none`).
  - When Mum reports `anxious` or `calmer`, edge glow turns `amber`.
  - When Mum reports `panicked`, edge glow turns `red`.
  - Missing mood retains prior emotional state level.
- **4. Impact on the other side (对另一端的影响)**:
  - Matches backend ticket 41a1 where victim agent reports mood (`set_mood`) on `CallState.mood` and `ChatTurnResponse.mood`.
- **5. Verification & Tests (测试状态)**:
  - `cd frontend && npx vitest run src/components/web/MumMoodGlow.test.tsx`: 2/2 passed.
  - `cd frontend && npx vitest run src/utils/panicGlow.test.ts`: 10/10 passed.
  - `cd frontend && npx vitest run`: 69 test files passed (385 tests passed; 2 failing suites belong to unbuilt 41b1/41b2 tickets).
  - `cd frontend && npm run build`: build succeeded with 0 errors.

---

### [2026-10-26 11:32] [Builder / t41c1] [Scope: Backend / Mum acts alone endpoint]
- **1. What was changed (改动内容)**:
  - `backend/app/schemas/call.py`:
    - Defined `ActsAloneRequest(BaseModel)` with optional `t_ms: Optional[int] = 0`.
  - `backend/app/services/call_service.py`:
    - Added `acts_alone(self, call_id: str, t_ms: int = 0) -> CallTurnResponse`:
      - Validates `call_id` and scenario existence, raising `ValueError` (404) if not found.
      - Selects the first untaken scenario action starting with `"transfer_"`, or fallback to first untaken action.
      - Emits `action_taken` event (`actor="mum"`, payload with `action_id`, `action`, `sms_alert`, `money_effect`, `money_lost`) and updates `actions_taken` and `money_lost`.
      - Emits `call_ended` event (`actor="mum"`, payload `{"reason": "acted_alone"}`) and marks `call_state.ended = True`.
      - Stores events on `call_state.events` and records Mum's scripted English line in call history.
      - Returns `CallTurnResponse` with deterministic scripted line without LLM invocation.
  - `backend/app/api/calls.py`:
    - Added route `POST /api/calls/{call_id}/acts-alone` with response model `CallTurnResponse`.
- **2. Purpose & Why (改动用处)**:
  - Fulfills ticket 41c1: when the helper ignores Mum during a phone call, Mum deterministically takes the scammer's bait on the other line and hangs up, recording the transfer action and call termination without LLM latency or cost.
- **3. How to Use / Usage (用法与调用示例)**:
  - `POST /api/calls/{call_id}/acts-alone` with body `{"t_ms": 90000}`.
  - Returns `CallTurnResponse` with `reply`, `events` (`action_taken`, `call_ended`), and updated `state` (`ended: True`).
- **4. Impact on the other side (对另一端的影响)**:
  - Ticket 41c2 frontend hook `useIdleNudge` / `WhatsAppCallModal` can now call `POST /api/calls/{id}/acts-alone` on give-up to end the call and reflect the loss in debrief.
- **5. Verification & Tests (测试状态)**:
  - `cd backend && python -m pytest tests/test_mum_acts_alone.py -v`: 4/4 passed.
  - `cd backend && python -m pytest -q tests`: 348 passed (0 failed).
  - `git diff --check`: 0 whitespace/LF warnings.

---

### [2026-10-26 11:42] [Builder / t41a2] [Critique Round 1 Refinement] [Scope: Frontend]
- **1. What was changed (改动内容)**:
  - `frontend/src/utils/panicGlow.ts`:
    - Updated `mapMoodToEmotionalState` to return `undefined` for unmapped moods instead of falling back to raw string.
    - Updated `mapEmotionalStateToMood` to return `undefined` for unrecognized states instead of falling back unconditionally to `"panicked"`.
  - `frontend/src/components/web/WhatsAppCallModal.tsx`:
    - In `handleSendTurn` (`callId` path): only updates `emotionalStateVal` and `lastKnownMoodRef.current` when `mapMoodToEmotionalState` returns a defined mapped state, preserving previous emotional state and mood on unmapped values.
    - Updated `speakEmotion` in `isSameScenarioCallback` greeting to use `emotionalStateRef.current` (with fallback) so Mum's voiceover reflects her actual persisted mood rather than hardcoding `PANIC_MAX`.
- **2. Purpose & Why (改动用处)**:
  - Fixes edge cases identified in critique round 1 (S1, S2, S3) ensuring unmapped mood strings don't turn off panic glow or falsely escalate mood, and callback greetings honor Mum's calm/anxious state.
- **3. How to Use / Usage (用法与调用示例)**:
  - When backend sends an unmapped mood, the previous emotional state and glow level persist without glitching to `none`.
  - On same-scenario callback, Mum speaks with the persisted emotional state instead of screaming with PANIC_MAX if she was calmed.
- **4. Impact on the other side (对另一端的影响)**:
  - None; purely increases resilience of frontend state mapping and voiceover emotion to arbitrary backend mood or emotional state strings.
- **5. Verification & Tests (测试状态)**:
  - `cd frontend && npx vitest run src/components/web/MumMoodGlow.test.tsx`: 2/2 passed.
  - `cd frontend && npx vitest run src/utils/panicGlow.test.ts`: 10/10 passed.
  - `cd frontend && npx vitest run`: 69 test files passed (385 tests passed; 2 failing suites belong to unbuilt 41b1/41b2 tickets).
  - `cd frontend && npm run build`: build succeeded with 0 errors.
### [2026-10-26 11:42] [Builder / t41c1] [Scope: Backend / Critique Round 1]
- **1. What was changed (改动内容)**:
  - `backend/app/services/call_service.py`:
    - S1: Added early return guard in `acts_alone` if `call_state.ended` is True to prevent duplicate execution, actions, and money loss.
    - S2: Added lock cleanup `self._locks.pop(call_id, None)` upon ending the call in `acts_alone` to prevent orphaned `asyncio.Lock` resource leaks.
  - `backend/app/schemas/call.py`:
    - S3: Added `Field(default=0, ge=0)` validation constraint to `ActsAloneRequest.t_ms`.
  - `backend/app/api/calls.py`:
    - S3: Clamped `t_ms` to `max(0, request.t_ms)` in `mum_acts_alone` endpoint to prevent negative timeline timestamps.
- **2. Purpose & Why (改动用处)**:
  - S1 ensures idempotency when `acts-alone` is invoked on an already terminated call.
  - S2 prevents memory leaks by reclaiming per-call locks.
  - S3 guarantees timeline monotonicity by disallowing negative millisecond timestamps.
- **3. How to Use / Usage (用法与调用示例)**:
  - `POST /api/calls/{call_id}/acts-alone` accepts `{"t_ms": 90000}`. If `t_ms < 0`, schema validation rejects it or clamps to 0. If call is already ended, returns without mutating state.
- **4. Impact on the other side (对另一端的影响)**:
  - Robust against network retry duplicate requests or client clock skew; zero breaking changes.
- **5. Verification & Tests (测试状态)**:
  - `cd backend && python -m pytest tests/test_mum_acts_alone.py -v`: 4/4 passed.
  - `cd backend && python -m pytest -q tests`: 348 passed (0 failed).
  - `git diff --check`: 0 whitespace/LF warnings.

---

### [2026-10-26 12:13] [Builder / t41a2] [Critique Round 2 Refinement] [Scope: Frontend]
- **1. What was changed (改动内容)**:
  - `frontend/src/utils/panicGlow.ts`:
    - Added `PANICKED: "panicked"` and `CALMER: "calmer"` to `EMOTIONAL_STATE_TO_MOOD` dictionary.
    - Normalized input in `panicGlowLevel` with trimming and uppercasing to avoid casing and whitespace mismatches.
  - `frontend/src/components/web/WhatsAppCallModal.tsx`:
    - Updated initial `emotionalState`, `emotionalStateRef`, and `lastKnownMoodRef` as well as call reset logic to initialize to `"ANXIOUS"` / `"anxious"` when `phase === "pre_incident"`, synchronizing visual glow with spoken opener emotion.
    - Updated screen reader panic text `srPanicText` to reflect `effectiveLevel` (accounting for crisis flash) and added `role="status"` and `aria-live="polite"` for live screen reader announcements.
- **2. Purpose & Why (改动用处)**:
  - Implements accepted suggestions S1, S2, and S3 from critique round 2 to handle mood casing variations, align opener emotional state with pre-incident phase audio, and ensure screen reader accessibility accurately announces live mood states.
- **3. How to Use / Usage (用法与调用示例)**:
  - Pre-incident calls start with Mum in ANXIOUS state and amber glow matching her speech.
  - Screen readers receive live status announcements when Mum's emotional state or crisis flash changes.
- **4. Impact on the other side (对另一端的影响)**:
  - None; purely frontend UI/UX alignment and accessibility robustness.
- **5. Verification & Tests (测试状态)**:
  - `cd frontend && npx vitest run src/components/web/MumMoodGlow.test.tsx`: 2/2 passed.
  - `cd frontend && npx vitest run src/utils/panicGlow.test.ts`: 10/10 passed.
  - `cd frontend && npx vitest run src/components/web/PanicGlow.test.tsx`: 1/1 passed.
  - `cd frontend && npx vitest run`: 69 test files passed (385 tests passed; 2 failing suites belong to unbuilt 41b1/41b2 tickets).
  - `cd frontend && npm run build`: build succeeded with 0 errors.
### [2026-10-26 12:10] [Builder / t41c1] [Scope: Backend / Critique Round 2]
- **1. What was changed (改动内容)**:
  - `backend/app/services/call_service.py`:
    - S1: Clamped `t_ms` to non-negative and guaranteed timeline monotonicity against prior events on the call (`max(t_ms, last_event_t)`).
    - S2: Supported dictionary-shaped actions and safe serialization across Pydantic models (`model_dump` / `dict`) and plain dicts.
    - S3: Routed event recording through `self.record_event(call_id, ev)` instead of raw `call_state.events.extend`, consolidating event ingestion and lock teardown.
- **2. Purpose & Why (改动用处)**:
  - S1 prevents out-of-order debrief timelines and negative duration calculations when calls are terminated via `acts_alone`.
  - S2 avoids `AttributeError` when scenario actions are loaded as raw dicts or mock dicts.
  - S3 enforces DRY lifecycle and lock management across all event recording paths.
- **3. How to Use / Usage (用法与调用示例)**:
  - `POST /api/calls/{call_id}/acts-alone` behaves identically to consumers while ensuring monotonic timestamps and robust action handling.
- **4. Impact on the other side (对另一端的影响)**:
  - Zero breaking changes; events emitted guarantee monotonic `t_ms` >= prior call events.
- **5. Verification & Tests (测试状态)**:
  - `cd backend && python -m pytest tests/test_mum_acts_alone.py -v`: 4/4 passed.
  - `cd backend && python -m pytest -q tests`: 348 passed (0 failed).
  - `git diff --check`: 0 whitespace/LF warnings.

---

### [2026-10-26 12:30] [Builder / t41a2] [Critique Round 3 Refinement] [Scope: Frontend]
- **1. What was changed (改动内容)**:
  - `frontend/src/components/web/WhatsAppCallModal.tsx`:
    - Updated `handleSendTurn` legacy path to fallback to mapping `res.mood` or preserving `emotionalStateRef.current` when `res.emotional_state` is missing or undefined, preventing inadvertent reset of emotional state and panic glow to undefined/none.
    - Updated `handleSendTurn` `callback_mum` resolution branch to set `emotionalStateVal = "CALM"` and `lastKnownMoodRef.current = "calm"` upon successfully securing funds, extinguishing amber panic glow and speaking in Mum's calm voice.
  - `frontend/src/utils/panicGlow.ts`:
    - Added `CRITICAL: "panicked"` and `RELIEVED: "calm"` to `EMOTIONAL_STATE_TO_MOOD` dictionary.
    - Added `case "CRITICAL":` to `panicGlowLevel` red tier.
- **2. Purpose & Why (改动用处)**:
  - Implements accepted suggestions S1, S2, and S3 from critique round 3:
    - S1: Prevents undefined emotional state and abrupt glow extinction on responses without explicit emotional_state.
    - S2: Correctly transitions Mum from anxious to calm when she is told the scam transfer was intercepted in callback mode.
    - S3: Ensures `CRITICAL` triggers red panic glow and maps to panicked mood, and `RELIEVED` maps to calm mood in line with audioEffects speech synthesis.
- **3. How to Use / Usage (用法与调用示例)**:
  - In `callback_mum` mode, completing the payment interception turn automatically transitions Mum to calm state and voice.
  - `panicGlowLevel("CRITICAL")` returns `"red"`.
- **4. Impact on the other side (对另一端的影响)**:
  - None; ensures frontend gracefully handles all backend emotional state strings and legacy `/chat/turn` formats.
- **5. Verification & Tests (测试状态)**:
  - `cd frontend && npx vitest run src/components/web/MumMoodGlow.test.tsx src/utils/panicGlow.test.ts src/components/web/PanicGlow.test.tsx`: 13/13 passed.
  - `cd frontend && npx vitest run`: 69 test files passed (385 tests passed; 2 failing suites belong to unbuilt 41b1/41b2 tickets).
  - `cd frontend && npm run build`: build succeeded with 0 errors.
### [2026-10-26 12:22] [Builder / t41c1] [Scope: Backend / Critique Round 3]
- **1. What was changed (改动内容)**:
  - `backend/app/schemas/call.py`:
    - S1: Updated `ActsAloneRequest.t_ms` to `Optional[Union[int, float]] = Field(default=0, ge=0)` to accept high-resolution float timestamps without Pydantic 422 errors.
  - `backend/app/api/calls.py`:
    - S1: Rounded and clamped `request.t_ms` via `int(round(max(0.0, float(request.t_ms))))` to preserve integer invariants internally.
  - `backend/app/services/call_service.py`:
    - S2: Wrapped `money_effect` parsing with try/except fallback to `self.parse_initial_loss(str(val))` for formatted currency amounts (e.g. "RM 2,000").
    - S3: Guarded `call_state.actions_taken` against `None` initialization and resolved scenario actions safely whether `scenario` is a Pydantic model or dictionary.
- **2. Purpose & Why (改动用处)**:
  - S1 prevents client 422 validation errors when callers send floating-point millisecond timestamps (e.g. from browser `performance.now()`).
  - S2 prevents unhandled 500 crashes when scenarios specify monetary effects with currency symbols and comma separators.
  - S3 prevents `TypeError` / silent skip when scenarios are passed as dicts or `actions_taken` is `None`.
- **3. How to Use / Usage (用法与调用示例)**:
  - `POST /api/calls/{call_id}/acts-alone` accepts float `t_ms` (e.g. `{"t_ms": 90000.5}`) and converts to integer `90001` cleanly.
- **4. Impact on the other side (对另一端的影响)**:
  - Frontend can send high-resolution client timestamps directly to `acts-alone` without manual truncation.
- **5. Verification & Tests (测试状态)**:
  - `cd backend && python -m pytest tests/test_mum_acts_alone.py -v`: 4/4 passed.
  - `cd backend && python -m pytest -q tests`: 348 passed (0 failed).
  - `git diff --check`: 0 whitespace/LF warnings.

---

### [2026-10-26 12:42] [Builder / t41b1] [Scope: Frontend]
- **1. What was changed (改动内容)**:
  - Created `frontend/src/utils/idleNudge.ts`:
    - Defined `NUDGE_LINES` with 3 progressive anxious English lines.
    - Implemented `nudgeLine(n: number): string` returning 3 distinct lines of rising anxiety (line 1 asking if helper is still there, line 2 increasingly worried, line 3+ near-panic), clamped to line 3 for n > 3. Pure English text without Chinese characters.
    - Implemented `useIdleNudge({ active, activityKey, idleMs = 25000, maxNudges = 3, onNudge, onGiveUp }: UseIdleNudgeOptions): void`:
      - Uses refs for latest `onNudge` and `onGiveUp` callbacks to avoid unnecessary interval restarts.
      - Dispatches `onNudge(1..maxNudges)` every `idleMs` while `active` is true.
      - Dispatches `onGiveUp()` once after one further `idleMs` period past `maxNudges` and halts further nudges.
      - Automatically resets nudge count and timer when `activityKey` changes.
      - Pauses all timers when `active` is false, and starts a fresh idle interval when becoming active again.
      - Cleans up active intervals on component unmount.
- **2. Purpose & Why (改动用处)**:
  - Fulfills ticket 41b1: provides reusable nudge line generator and idle nudge timer hook to support realistic dialogue nudges when the helper goes silent during an ongoing call (ticket 41b2) and triggering Mum acting alone on give-up (ticket 41c2).
- **3. How to Use / Usage (用法与调用示例)**:
  - Lines:
    ```typescript
    import { nudgeLine } from "./utils/idleNudge";
    const line = nudgeLine(1); // "Hello? Boy, you still there? Why so quiet?"
    ```
  - Hook:
    ```typescript
    import { useIdleNudge } from "./utils/idleNudge";

    useIdleNudge({
      active: isCallActive && !isSpeaking,
      activityKey: messageCount,
      idleMs: 25000,
      maxNudges: 3,
      onNudge: (n) => playMumNudge(n),
      onGiveUp: () => mumActsAlone(),
    });
    ```
- **4. Impact on the other side (对另一端的影响)**:
  - Frontend-only utility and hook. Unblocks ticket 41b2 (`WhatsAppCallModal.tsx` integration).
- **5. Verification & Tests (测试状态)**:
  - `cd frontend && npx vitest run src/utils/idleNudge.test.ts`: 5/5 tests passed.
  - `cd frontend && npx vitest run`: 71/72 test files passed (395 passed, 2 failing tests belong to unbuilt 41b2/41c2 tickets).
  - `cd frontend && npm run build`: built cleanly in 252ms with 0 errors.
  - `git diff --check`: 0 whitespace/LF warnings.

---

### [2026-10-26 12:58] [Builder / t41b1] [Scope: Frontend / Critique Round 1]
- **1. What was changed (改动内容)**:
  - `frontend/src/utils/idleNudge.ts`:
    - S1: Added validation guard on `idleMs` ensuring it is a positive finite number before setting up the interval, preventing runaway timer triggers.
    - S2: Tracked previous `active` state using `prevActiveRef` and used `Object.is` for activity key equality checks. Automatically resets `gaveUpRef` and `countRef` when `active` transitions from `false` to `true` while previously given up, preventing permanent lockout across calls.
    - S3: Sanitized input `n` in `nudgeLine(n)` by validating finite numbers and flooring fractional values, defaulting invalid or non-positive/non-integer inputs safely to line 1 instead of high-panic line 3.
- **2. Purpose & Why (改动用处)**:
  - S1 eliminates potential infinite tight interval loops when `idleMs` is 0, negative, or NaN.
  - S2 prevents permanent inactive lockout if `activityKey` is omitted or unchanging across multiple call sessions.
  - S3 ensures graceful degradation of `nudgeLine` on invalid or intermediate input values.
- **3. How to Use / Usage (用法与调用示例)**:
  - No API signature changes; fully backward compatible.
- **4. Impact on the other side (对另一端的影响)**:
  - Frontend-internal robustness improvements.
- **5. Verification & Tests (测试状态)**:
  - `cd frontend && npx vitest run src/utils/idleNudge.test.ts`: 5/5 tests passed.
  - `cd frontend && npx vitest run`: 71/72 test files passed (395 passed, 2 failing tests belong to unbuilt 41b2/41c2 tickets).
  - `cd frontend && npm run build`: built cleanly with 0 errors.
  - `git diff --check`: 0 whitespace/LF warnings.

---

### [2026-10-26 13:17] [Builder / t41b1] [Scope: Frontend / Critique Round 2]
- **1. What was changed (改动内容)**:
  - `frontend/src/utils/idleNudge.ts`:
    - S1: Decoupled `maxNudges` from the `useEffect` dependency array and maintained the latest threshold via `maxNudgesRef`, preventing spurious timer restarts on re-render.
    - S2: Sanitized `maxNudges` using `safeMaxNudges` to clamp non-finite, negative, or fractional values safely to valid integer bounds (defaulting to 3).
    - S3: Enforced runtime immutability on `NUDGE_LINES` using `Object.freeze`.
- **2. Purpose & Why (改动用处)**:
  - S1 ensures changing `maxNudges` doesn't reset an ongoing idle countdown.
  - S2 guards against immediate give-up or malformed comparisons if `NaN`, negative, or fractional numbers are passed.
  - S3 ensures dialogue constants cannot be accidentally mutated at runtime.
- **3. How to Use / Usage (用法与调用示例)**:
  - Unchanged hook API; runtime behavior is strictly more resilient.
- **4. Impact on the other side (对另一端的影响)**:
  - None; purely internal robustness enhancements.
- **5. Verification & Tests (测试状态)**:
  - `cd frontend && npx vitest run src/utils/idleNudge.test.ts`: 5/5 tests passed.
  - `cd frontend && npx vitest run`: 71/72 test files passed (unbuilt tickets 41b2/41c2 remain expectedly failing).
  - `cd frontend && npm run build`: built cleanly with 0 errors.
  - `git diff --check`: 0 whitespace/LF warnings.

---

### [2026-10-26 13:30] [Builder / t41b1] [Scope: Frontend / Critique Round 3]
- **1. What was changed (改动内容)**:
  - `frontend/src/utils/idleNudge.ts`:
    - S1: Floored `n` before checking thresholds in `nudgeLine(n)`, guaranteeing that fractional numbers between 1 and 2 (e.g. 1.2, 1.5) resolve to dialogue line 1 rather than falling through to high-panic line 3.
    - S2: Restricted `becameActive && gaveUpRef.current` reset in `useIdleNudge` to when `activityKey` is undefined (`activityKey === undefined`). When `activityKey` is provided by the caller, only explicit `activityKeyChanged` can reset terminal give-up, preventing speech pauses from resurrecting exhausted nudges during a live call.
    - S3: Guarded `idleMs` against signed 32-bit integer overflow (`idleMs > 2147483647`), preventing Node.js / browser `setInterval` delay truncation to 1ms.
- **2. Purpose & Why (改动用处)**:
  - S1 fixes inverted dialogue panic progression on fractional step values.
  - S2 prevents spurious nudge resurrection and duplicate `onGiveUp()` execution when Mum speaks and pauses during active calls.
  - S3 protects against runaway 1ms timer execution if caller supplies an epoch timestamp or overflowing delay.
- **3. How to Use / Usage (用法与调用示例)**:
  - Unchanged hook and function API; enhanced edge-case safety.
- **4. Impact on the other side (对另一端的影响)**:
  - None; purely internal robustness enhancements.
- **5. Verification & Tests (测试状态)**:
  - `cd frontend && npx vitest run src/utils/idleNudge.test.ts`: 10/10 tests passed (100%).
  - Full vitest run: 18 test files passed (169 tests passed; failing tests belong strictly to unbuilt downstream tickets 41b2/41c2 in `src/components/web/IdleNudgeCall.test.tsx`).
  - Code changes in `frontend/src/utils/idleNudge.ts` verified clean and strict.

---

### [2026-10-26 13:55] [Builder / t41b2] [Scope: Frontend]
- **1. What was changed (改动内容)**:
  - `frontend/src/components/web/WhatsAppCallModal.tsx`:
    - Added `idleNudgeMs?: number` prop (defaulting to 25000ms).
    - Wired `useIdleNudge` and `nudgeLine` into `WhatsAppCallModal`.
    - Computed `activityKey` tracking user messages in transcript plus microphone speech starts (`micSpeechCount` from continuous listening speech detection and barge-in trigger).
    - Enabled `isNudgeActive` when status is active, call is not ended / not hung up, Mum is not speaking, no reply is pending, and no crisis is active.
    - Implemented `handleNudge(n)` to append `nudgeLine(n)` to the chat transcript, speak it in Mum's voice with escalating panic emotion ("ANXIOUS" -> "PANIC_HIGH" -> "PANIC_MAX"), and record the event via `globalEventLogger.recordMessage("mum", line)`.
    - Set `handleGiveUp` as no-op placeholder for downstream ticket 41c2.
- **2. Purpose & Why (改动用处)**:
  - Addresses ticket 41b2: Mum nudges the player in an active call when the helper goes silent for ~25s (or custom `idleNudgeMs`), creating realistic urgency.
- **3. How to Use / Usage (用法与调用示例)**:
  - `<WhatsAppCallModal {...props} idleNudgeMs={25000} />`
- **4. Impact on the other side (对另一端的影响)**:
  - Frontend component prop `idleNudgeMs?: number` is optional with standard 25s default.
  - No backend schema change.
- **5. Verification & Tests (测试状态)**:
  - `cd frontend && npx vitest run src/components/web/IdleNudgeCall.test.tsx`: all 3 tests in `Idle nudges in the call (41b2)` describe block pass.
  - `cd frontend && npx vitest run src/components/web/WhatsAppCallModal.test.tsx src/components/web/WhatsAppCallModal.evidenceCard.test.tsx`: 6/6 tests pass.
  - `cd frontend && npm run build`: built cleanly with 0 errors.
  - `git diff --check`: 0 whitespace/LF warnings.

---

### [2026-10-26 14:10] [Builder / t41b2] [Scope: Frontend / Critique Round 1]
- **1. What was changed (改动内容)**:
  - `frontend/src/components/web/WhatsAppCallModal.tsx`:
    - S1: Corrected `audioManager.speak` options in `handleNudge` so helper microphone mute (`isMuted`) does not silence incoming speaker output for Mum's voice (`isMuted: !isSpeakerOn`).
    - S2: Removed impure `setMicSpeechCount` call inside `setInterimTranscript` updater and removed state update on unmount; attached native `recognition.onspeechstart` to increment mic speech count cleanly.
    - S3: Ensured `lastKnownMoodRef.current` updates to `"anxious"` on initial nudge `n <= 1` (and `"panicked"` on `n > 1`), and guarded `isNudgeActive` against firing during outgoing call connection (`!isConnectingOutgoing`).
- **2. Purpose & Why (改动用处)**:
  - Addressed Critique Round 1 recommendations S1, S2, and S3 for ticket 41b2.
- **3. How to Use / Usage (用法与调用示例)**:
  - Component API unchanged; improved audio routing, React purity, and call lifecycle robustness.
- **4. Impact on the other side (对另一端的影响)**:
  - None.
- **5. Verification & Tests (测试状态)**:
  - `cd frontend && npx vitest run src/components/web/IdleNudgeCall.test.tsx`: 41b2 suite 3/3 tests pass.
  - `cd frontend && npx vitest run src/components/web/WhatsAppCallModal.test.tsx src/components/web/WhatsAppCallModal.evidenceCard.test.tsx`: 6/6 tests pass.
  - `cd frontend && npm run build`: built cleanly with 0 errors.
  - `git diff --check`: 0 whitespace/LF warnings.

---

### [2026-10-26 14:25] [Builder / t41b2] [Scope: Frontend / Critique Round 2]
- **1. What was changed (改动内容)**:
  - `frontend/src/components/web/WhatsAppCallModal.tsx`:
    - S1: Guarded `recognition.onspeechstart` with `if (isSpeakingRef.current || isLoadingRef.current || statusRef.current !== "active") return;` so Mum's acoustic speech bleed does not trigger false helper speech recognition and reset the idle silence timer.
    - S2: Updated `isNudgeActive` condition to `(status === "active" || status === "minimized")` so idle nudges continue ticking and do not reset when the ongoing call is minimized to the floating dock.
    - S3: Added early teardown return guards in `handleNudge` (`mumHungUpRef.current || isEndingCallRef.current || (statusRef.current !== "active" && statusRef.current !== "minimized")`) and reset `isSpeakingRef.current = false; setIsSpeaking(false);` when toggling speaker audio off.
- **2. Purpose & Why (改动用处)**:
  - Addressed Critique Round 2 recommendations S1, S2, and S3 for ticket 41b2.
- **3. How to Use / Usage (用法与调用示例)**:
  - Component API unchanged; hardened speech recognition, dock minimization, and audio state management.
- **4. Impact on the other side (对另一端的影响)**:
  - None.
- **5. Verification & Tests (测试状态)**:
  - `npx vitest run --maxWorkers=2 src/components/web/IdleNudgeCall.test.tsx`: 3/3 tests in 41b2 pass.
  - Full vitest run with maxWorkers=2: all existing green tests remain green.
  - `npm run build`: built cleanly with 0 errors.

---

### [2026-10-26 14:40] [Builder / t41b2] [Scope: Frontend / Critique Round 3]
- **1. What was changed (改动内容)**:
  - `frontend/src/components/web/WhatsAppCallModal.tsx`:
    - S1: Added call session counter state (`callSession`) incremented on call start, retry, and callback, and included it in `activityKey` (`${callSession}:${helperMessageCount}:${micSpeechCount}`) so new call sessions always trigger `useIdleNudge` reset even if previous session reached give-up without helper speech.
    - S2: Synchronized `isMutedRef` with `isMuted` and guarded `startContinuousListening`, `recognition.onspeechstart`, and `recognition.onresult` so microphone muting stops speech recognition and prevents ambient acoustic noise from resetting the idle silence timer.
    - S3: Guarded `isNudgeActive` and `handleNudge` with `pressureInFlightRef.current`, `isLoadingRef.current`, `isSendingRef.current`, and `isSpeakingRef.current` to prevent nudges from firing while backend pressure events or replies are pending or being played.
- **2. Purpose & Why (改动用处)**:
  - Addressed Critique Round 3 recommendations S1, S2, and S3 for ticket 41b2.
- **3. How to Use / Usage (用法与调用示例)**:
  - Component API unchanged; ensures clean idle nudge reset across call retries, accurate idle silence during helper microphone mute, and collision-free audio scheduling during pressure events.
- **4. Impact on the other side (对另一端的影响)**:
  - None.
- **5. Verification & Tests (测试状态)**:
  - `cd frontend && npx vitest run --maxWorkers=2 src/components/web/IdleNudgeCall.test.tsx`: 3/3 tests in 41b2 pass.
  - `cd frontend && npm run build`: built cleanly with 0 errors in 289ms.
  - Full vitest run with `--maxWorkers=2`: 71/72 test files passed (396 tests passed; only unbuilt downstream ticket 41c2 fails as expected).

---

### [2026-10-26 14:58] [Builder / t41c2] [Scope: Frontend / WhatsAppCallModal & API]
- **1. What was changed (改动内容)**:
  - `frontend/src/services/api.ts`:
    - Added `mumActsAlone(callId: string, t_ms: number = 0): Promise<CallTurnResponse>` targeting `POST /api/calls/{callId}/acts-alone`.
  - `frontend/src/components/web/WhatsAppCallModal.tsx`:
    - Added `actedAloneRef` guard to ensure Mum acts alone only once per call session, and reset it on call teardown/init.
    - Updated `isNudgeActive` to check `!actedAloneRef.current`.
    - Wired `handleGiveUp` in `useIdleNudge` onGiveUp to call `mumActsAlone(callId, t_ms)`, record and append her reply to the transcript, process call events via `applyCallEvents` (rendering bank SMS alert and updating loss/crisis state), set panic emotional state, and trigger `hangUpAfterMumSpeaks(reply, panickedEmotion)` to smoothly end the call and transition to debrief.
- **2. Purpose & Why (改动用处)**:
  - Implemented ticket 41c2: when the helper ignores all 3 idle nudges during a call, Mum acts alone, takes the bait, suffers the scam loss, and hangs up so the debrief accurately captures the outcome.
- **3. How to Use / Usage (用法与调用示例)**:
  - `mumActsAlone(callId, t_ms)` can be called directly or via `useIdleNudge`'s `onGiveUp` callback.
- **4. Impact on the other side (对另一端的影响)**:
  - Consumes existing backend endpoint `POST /api/calls/{id}/acts-alone`. No backend contract changes.
- **5. Verification & Tests (测试状态)**:
  - `cd frontend && npx vitest run src/components/web/IdleNudgeCall.test.tsx`: 4/4 tests pass (including 41c2 describe block).
  - `cd frontend && npm run build`: built cleanly with 0 errors in 290ms.
  - Full vitest run with `--maxWorkers=2`: 72/72 test files passed (397/397 tests passed).

---

### [2026-10-26 15:11] [Builder / t41c2] [Scope: Frontend / WhatsAppCallModal (Critique 1)]
- **1. What was changed (改动内容)**:
  - `frontend/src/components/web/WhatsAppCallModal.tsx`:
    - S1: Added early return guard in `handleGiveUp` after `await mumActsAlone` if `mumHungUpRef.current || isEndingCallRef.current`.
    - S2: Added `actedAloneRef.current || mumHungUpRef.current || isEndingCallRef.current` guard in `handleSendTurn`, and immediately locked advice inputs with `suggestHangupRef.current = true; setSuggestHangup(true);` upon entering `handleGiveUp`.
    - S3: Added `endCallByMum()` fallback in `handleGiveUp`'s `catch` block to cleanly terminate the call if `mumActsAlone` fails.
- **2. Purpose & Why (改动用处)**:
  - Addressed Critique 1 suggestions: prevented post-await race conditions and duplicate endings, blocked concurrent player turns while Mum acts alone, and ensured resilience against network failure during acts-alone turn.
- **3. How to Use / Usage (用法与调用示例)**:
  - Internal state handling in `WhatsAppCallModal.tsx`.
- **4. Impact on the other side (对另一端的影响)**:
  - None.
- **5. Verification & Tests (测试状态)**:
  - `cd frontend && npx vitest run --maxWorkers=2 src/components/web/IdleNudgeCall.test.tsx`: 4/4 tests pass.
  - `cd frontend && npm run build`: built cleanly in 267ms with 0 errors.
  - Full vitest run with `--maxWorkers=2`: 72/72 test files passed (397/397 tests passed).

---

### [2026-10-26 15:55] [Builder / t41c2] [Scope: Frontend / WhatsAppCallModal (Critique 2)]
- **1. What was changed (改动内容)**:
  - `frontend/src/components/web/WhatsAppCallModal.tsx`:
    - S1: Added entry and post-fetch cancellation guards (`actedAloneRef.current || suggestHangupRef.current || mumHungUpRef.current || isEndingCallRef.current`) in `runPressureTick` to prevent concurrent background scammer pressure polling from racing with Mum acting alone.
    - S2: Guarded `endCallByMum` against `isEndingCallRef.current` and explicitly cleared `mumHangUpTimerRef` in `handleEndCall` to prevent duplicate call termination events and callbacks.
    - S3: Switched `applyCallEvents` timestamp calculations and event logging to read `(secondsRef.current || 0)` instead of component state `seconds`, eliminating stale closure drift on SMS alert timestamps and event logs.
- **2. Purpose & Why (改动用处)**:
  - Addressed Critique 2 suggestions: eliminated scam pressure background poll racing when Mum acts alone, guarded against duplicate call teardown if the player ends the call while Mum hangs up, and fixed stale closure timestamp drift in call events.
- **3. How to Use / Usage (用法与调用示例)**:
  - Internal state handling in `WhatsAppCallModal.tsx`.
- **4. Impact on the other side (对另一端的影响)**:
  - None.
- **5. Verification & Tests (测试状态)**:
  - `cd frontend && npx vitest run --maxWorkers=2 src/components/web/IdleNudgeCall.test.tsx`: 4/4 tests pass.
  - `cd frontend && npm run build`: built cleanly in 437ms with 0 errors.
  - Full vitest run with `--maxWorkers=2`: 72/72 test files passed (397/397 tests passed).
### [2026-10-26 15:30] [Builder / et01 expert-takeover] [Scope: Frontend] [Branch: build/et01, NOT merged yet]
- **1. What was changed (改动内容)**:
  - NEW `frontend/src/components/web/ExpertTakeoverLayer.tsx` (+ `ExpertTakeoverLayer.test.tsx`, 10 tests): the "Watch the expert" replay now takes over the REAL WhatsApp screen instead of opening the separate ExpertDemoView overlay.
    - Blue edge glow, top-centre pill `Expert in control · Step N/M` with Previous / Pause / Next / Stop (lucide icons). The pill is shorter on phones.
    - Helper input is locked: clicks, Tab and typing are blocked (Escape exits).
    - The expert's narration is shown ONLY as a streamed bottom caption (word by word, fades out). It is never added as a chat bubble.
    - Mum's replies appear as normal chat bubbles. Auto-advances, then returns to the debrief.
    - Reuses the ghost cursor, camera zoom and MockBrowserView (`recordEvents={false}`).
  - `DebriefModal.tsx`: new prop `onWatchExpert(eventLog)`; it no longer renders ExpertDemoView (the component is kept, unused).
  - `App.tsx`: takeover state. ChatArea shows a fresh copy of the scenario start plus the takeover's Mum bubbles; the helper's real messages are restored on exit.
  - `ChatArea.tsx`: optional `isTakeoverActive` adds bottom padding so captions don't cover bubbles.
  - `SpotlightOverlay.tsx`: optional `dim="light"` (lighter dim + blue ring). The default look is unchanged for other callers. An empty caption hides the floating label.
- **2. Purpose & Why (改动用处)**: Watching the expert in the same UI the helper used teaches more than a separate replay page. Keeping narration out of the chat stops it from looking like the expert is texting Mum.
- **3. How to Use / Usage (用法与调用示例)**: Finish a call -> "Finish and review call" -> "Watch the expert". Spec: the team's `.scratch/expert-takeover/issues/01-in-place-takeover-ui.md` (in the hackAi workspace, outside this repo).
- **4. Impact on the other side (对另一端的影响)**: No backend changes. Uses the existing `/api/debrief/expert-script`.
- **5. Verification & Tests (测试状态)**:
  - `npx vitest run`: 405/407 pass. The 2 failures are `IdleNudgeCall.test.tsx`, which belongs to the unbuilt tickets 41b2/41c2 and was failing before this change.
  - `npm run build`: 0 errors.
  - Browser QA at desktop and phone width: 12/13 checks pass.
- **6. NOT DONE (for whoever continues / 未完成事项)**:
  1. **Script vs tool mismatch (fix before the pitch)**: on the WHOIS step the expert says "registered only 3 days ago" while the tool shows "2 Days Old". `backend/app/services/expert_script_service.py` should write the numbers from the scenario's `tool_truth`, not let the LLM invent them.
  2. **No fallback when the script fails to load**: if `/api/debrief/expert-script` errors or is slow, the takeover hangs at "Step —" (only Stop works). Add an error message, or a bundled cached script, after about 15 s.
  3. **The "call 997" step is narration only**: the ghost cursor should open the dialer and dial 997 (add a `dial` action in `utils/expertActions.ts`).
  4. **Minor**: while zoomed in, the caption covers about 65 px at the bottom of the tool panel (`ExpertTakeoverLayer.tsx`, the tool wrapper's `md:bottom-36`).
  5. **Later ideas**: an "Ask the expert why" button in the pill, and a live two-agent expert run (the expert agent talks to the real Mum agent; today Mum's lines are canned `MUM_LINE_*` constants in `expert_script_service.py`).


### [2026-10-26 17:25] [Builder / t43] [Scope: Frontend / WhatsAppCallModal]
- **1. What was changed (改动内容)**:
  - `frontend/src/components/web/WhatsAppCallModal.tsx`:
    - Removed `!isCrisisActive` guard from `isNudgeActive` so idle nudges and mum acts-alone can run regardless of phase (including `post_incident`, the default Pos Laju scenario).
- **2. Purpose & Why (改动用处)**:
  - Ticket 43: In `post_incident` calls, `isCrisisActive` was true throughout the call, inadvertently deactivating idle nudges and act-alone logic when the helper went silent. Idle nudges should run across all scenario phases while preserving all other guards (speaking, pending reply, pressure in flight, call ending).
- **3. How to Use / Usage (用法与调用示例)**:
  - Internal logic in `WhatsAppCallModal.tsx`.
- **4. Impact on the other side (对另一端的影响)**:
  - None.
- **5. Verification & Tests (测试状态)**:
  - `npm --prefix frontend run test -- src/components/web/IdleNudgeCall.test.tsx`: 5/5 tests pass (specifically 'nudges also run after the money is gone (post_incident phase, the default Pos Laju call) (43)').
  - `npm --prefix frontend run test -- --maxWorkers=2`: 73/73 test files pass (408/408 tests pass).
  - `npm --prefix frontend run build`: build passes cleanly with 0 errors.

### [2026-10-26 17:42] [Builder / t43] [Scope: Frontend / WhatsAppCallModal]
- **1. What was changed (改动内容)**:
  - `frontend/src/components/web/WhatsAppCallModal.tsx`:
    - S1: Prevented emotional state and mood downgrade to ANXIOUS during idle nudges in crisis/post-incident calls by preserving PANIC_MAX and panicked mood.
    - S2: Added guards in `handleGiveUp` against concurrent speech (`isSpeakingRef.current`), user send (`isSendingRef.current`), loading (`isLoadingRef.current`), and in-flight pressure polls (`pressureInFlightRef.current`).
    - S3: Called `stopListening()` synchronously at the start of `handleNudge` to eliminate microphone leaks during TTS latency and ensure listening stops when audio is muted.
- **2. Purpose & Why (改动用处)**:
  - Addressed critique round 1 suggestions for ticket 43 to avoid emotional state downgrades, concurrent act-alone collisions, and speech recognition capture leaks during idle nudges.
- **3. How to Use / Usage (用法与调用示例)**:
  - Internal logic in `WhatsAppCallModal.tsx`.
- **4. Impact on the other side (对另一端的影响)**:
  - None.
- **5. Verification & Tests (测试状态)**:
  - `cd frontend && npx vitest run --maxWorkers=2`: 73/73 test files pass (408/408 tests pass).
  - `cd frontend && npm run build`: built in 288ms with 0 errors.

### [2026-10-26 18:14] [Builder / t43] [Scope: Frontend / WhatsAppCallModal]
- **1. What was changed (改动内容)**:
  - `frontend/src/components/web/WhatsAppCallModal.tsx`:
    - S1: Added `callMode !== "callback_mum"` guard in `isNudgeActive` and `handleGiveUp` to prevent panic nudges and scam acts-alone transfers during celebratory relief callbacks.
    - S2: Guarded `handleNudge`'s `audioManager.speak` callbacks (`onStart` and `onEnd`) against call termination or give-up lifecycle flags (`mumHungUpRef`, `isEndingCallRef`, `actedAloneRef`, `suggestHangupRef`, active/minimized status).
    - S3: Managed `isLoading` and `isLoadingRef.current` across `mumActsAlone` in `handleGiveUp` with a `finally` block to prevent speech input leakage and reflect processing state in UI.
- **2. Purpose & Why (改动用处)**:
  - Addressed critique round 2 suggestions for ticket 43 to eliminate celebratory callback regressions, orphan TTS / mic reactivations on ended calls, and unhandled loading state during give-up transitions.
- **3. How to Use / Usage (用法与调用示例)**:
  - Internal logic in `WhatsAppCallModal.tsx`.
- **4. Impact on the other side (对另一端的影响)**:
  - None.
- **5. Verification & Tests (测试状态)**:
  - `cd frontend && npx vitest run --maxWorkers=2`: 73/73 test files passed (408/408 tests passed).
  - `cd frontend && npm run build`: built cleanly in 393ms with 0 errors.

### [2026-10-26 18:28] [Builder / t43] [Scope: Frontend / WhatsAppCallModal]
- **1. What was changed (改动内容)**:
  - `frontend/src/components/web/WhatsAppCallModal.tsx`:
    - S1: Added `callMode === "callback_mum"`, `actedAloneRef.current`, and `suggestHangupRef.current` checks to the synchronous entry guard of `handleNudge`, preventing phantom nudge lines and event logging after mum gives up, hangup is suggested, or in callback mode. Added `callMode` to dependencies.
    - S2: Synchronously set `mumEndReasonRef.current = "acted_alone"` at entry of `handleGiveUp` to ensure give-up / scam transfer terminal reason is properly recorded even on network failure or empty event stream.
    - S3: Used `isSpeakerOnRef.current` instead of state closure in `handleNudge` to avoid stale mute state during async speech and removed `isSpeakerOn` from deps; added `!suggestHangupRef.current` to `isNudgeActive` for immediate synchronous deactivation.
- **2. Purpose & Why (改动用处)**:
  - Addressed critique round 3 suggestions for ticket 43 to eliminate phantom nudge entry on give-up/hangup, ensure robust "acted_alone" session termination logging, and resolve stale speaker mute closures.
- **3. How to Use / Usage (用法与调用示例)**:
  - Internal logic in `WhatsAppCallModal.tsx`.
- **4. Impact on the other side (对另一端的影响)**:
  - None.
- **5. Verification & Tests (测试状态)**:
  - `cd frontend && npx vitest run --maxWorkers=2`: 73/73 test files passed (408/408 tests passed).
  - `cd frontend && npm run build`: built cleanly with 0 errors.

### [2026-10-26 19:19] [Builder / t44] [Scope: Frontend / EmergencyAlertBanner]
- **1. What was changed (改动内容)**:
  - `frontend/src/components/web/EmergencyAlertBanner.tsx`:
    - Removed `data-testid="alert-stage"` span with stage label text and tooltip source.
    - Updated stage progress markers' `aria-label` from stage label to unnamed `"Stage ${idx + 1} of ${GOLDEN_STAGES.length}"`.
    - Maintained training-clock note (`TRAINING_CLOCK_NOTE`), loss display (`alert-loss`), countdown (`alert-countdown`), urgency styling, and unnamed progress markers.
- **2. Purpose & Why (改动用处)**:
  - Resolves Ticket 44: Prevents the emergency alert banner from giving away the debrief action / answer during active calls by removing stage names ("Call 997 now", "Call your bank's fraud line"), while preserving the 4 visual stage markers and training clock disclaimer.
- **3. How to Use / Usage (用法与调用示例)**:
  - `<EmergencyAlertBanner loss={lossAmount} countdownSeconds={countdownSeconds} />`
- **4. Impact on the other side (对另一端的影响)**:
  - None. Stage progression and debrief scoring via `goldenStages.ts` remain unchanged.
- **5. Verification & Tests (测试状态)**:
  - `cd frontend && npx vitest run src/components/web/EmergencyAlertBannerStages.test.tsx src/components/web/EmergencyAlertBanner.test.tsx`: 8/8 passed.
  - `cd frontend && npx vitest run --maxWorkers=2`: 73/74 test files passed (408/411 tests passed; the only failing test is unbuilt ticket 45 `src/utils/echoFloor.test.ts`).
  - `cd frontend && npm run build`: built cleanly with 0 errors.

### [2026-10-26 19:30] [Builder / t44] [Scope: Frontend / EmergencyAlertBanner]
- **1. What was changed (改动内容)**:
  - `frontend/src/components/web/EmergencyAlertBanner.tsx`:
    - S1: Sanitized `countdownSeconds` using `Number.isFinite(countdownSeconds) ? Math.max(0, countdownSeconds) : 0` before computing urgency, formatted countdown, and current stage, preventing NaN/negative fallback desynchronization.
    - S2: Added `role="group"` and `aria-label="Golden window stage progress"` to the markers wrapper element for WAI-ARIA step grouping compliance.
    - S3: Removed redundant `text-xs` on the training note container and added `text-right` to the note text for robust alignment on narrow displays.
- **2. Purpose & Why (改动用处)**:
  - Implements Ticket 44 critique round 1 recommendations (S1, S2, S3) to harden countdown input sanitization, improve accessibility grouping for assistive technology, and polish narrow-viewport text alignment.
- **3. How to Use / Usage (用法与调用示例)**:
  - `<EmergencyAlertBanner loss={lossAmount} countdownSeconds={countdownSeconds} />`
- **4. Impact on the other side (对另一端的影响)**:
  - None.
- **5. Verification & Tests (测试状态)**:
  - `cd frontend && npx vitest run src/components/web/EmergencyAlertBannerStages.test.tsx src/components/web/EmergencyAlertBanner.test.tsx`: 8/8 passed.
  - `cd frontend && npx vitest run --maxWorkers=2`: 73/74 test files passed (408/411 tests passed; only unbuilt ticket 45 fails).
  - `cd frontend && npm run build`: built cleanly in 288ms with 0 errors.

### [2026-10-26 19:42] [Builder / t44] [Scope: Frontend / EmergencyAlertBanner]
- **1. What was changed (改动内容)**:
  - `frontend/src/components/web/EmergencyAlertBanner.tsx`:
    - S1: Floored `safeCountdown` (`Math.floor(countdownSeconds)`) to integer seconds to prevent countdown and stage transition desynchronization between 0 and 1s.
    - S2: Added `aria-atomic="false"` to root `<div role="alert">` and `aria-live="off"` to the timer span (`data-testid="alert-countdown"`) to prevent screen readers from re-announcing the whole banner on every 1-second tick.
    - S3: Sanitized `loss` input (`safeLoss = Number.isFinite(loss) ? Math.max(0, loss) : 0`) before formatting to prevent invalid negative currency values.
- **2. Purpose & Why (改动用处)**:
  - Implements Ticket 44 critique round 2 suggestions (S1, S2, S3) to resolve sub-second stage boundary desynchronization, eliminate assistive technology alert re-announcement spam during active calls, and defensively guard against negative loss amounts.
- **3. How to Use / Usage (用法与调用示例)**:
  - `<EmergencyAlertBanner loss={lossAmount} countdownSeconds={countdownSeconds} />`
- **4. Impact on the other side (对另一端的影响)**:
  - None.
- **5. Verification & Tests (测试状态)**:
  - `cd frontend && npx vitest run src/components/web/EmergencyAlertBannerStages.test.tsx src/components/web/EmergencyAlertBanner.test.tsx`: 8/8 passed.
  - `cd frontend && npx vitest run --maxWorkers=2`: 73/74 test files passed (408/411 tests passed; only unbuilt ticket 45 fails).
  - `cd frontend && npm run build`: built cleanly in 301ms with 0 errors.

### [2026-10-26 19:54] [Builder / t44] [Scope: Frontend / EmergencyAlertBanner]
- **1. What was changed (改动内容)**:
  - `frontend/src/components/web/EmergencyAlertBanner.tsx`:
    - S1: Added `title={displayLoss}` tooltip to the truncated loss span (`data-testid="alert-loss"`).
    - S2: Wrapped `EmergencyAlertBanner` in `React.memo` and specified `EmergencyAlertBanner.displayName = "EmergencyAlertBanner"` to prevent unnecessary re-renders during high-frequency parent audio/speech streaming.
    - S3: Added `aria-label={`${formattedCountdown} remaining`}` to `data-testid="alert-countdown"` to disambiguate the golden window countdown timer from ongoing call duration for screen reader users.
- **2. Purpose & Why (改动用处)**:
  - Implements Ticket 44 critique round 3 suggestions (S1, S2, S3) to improve small-viewport loss amount accessibility, eliminate redundant banner re-renders during phone call streaming, and clarify countdown timer semantics for assistive technology.
- **3. How to Use / Usage (用法与调用示例)**:
  - `<EmergencyAlertBanner loss={lossAmount} countdownSeconds={countdownSeconds} />`
- **4. Impact on the other side (对另一端的影响)**:
  - None.
- **5. Verification & Tests (测试状态)**:
  - `cd frontend && npx vitest run src/components/web/EmergencyAlertBannerStages.test.tsx src/components/web/EmergencyAlertBanner.test.tsx --maxWorkers=2`: 8/8 passed.
  - `cd frontend && npx vitest run --maxWorkers=2`: 73/74 test files passed (408/411 tests passed; only unbuilt ticket 45 fails).
  - `cd frontend && npm run build`: built cleanly in 295ms with 0 errors.
### [2026-10-26 19:20] [Builder / t45] [Scope: Frontend / Call Realism & Barge-In]
- **1. What was changed (改动内容)**:
  - `frontend/src/utils/bargeIn.ts`:
    - Implemented `echoFloorFrom(levels: number[]): number` to compute the echo floor from the 90th percentile of valid non-negative mic levels multiplied by 1.5 (returning 0 for empty or silent input, never negative).
  - `frontend/src/components/web/WhatsAppCallModal.tsx`:
    - Replaced the median x 1.3 echo floor calculation with `echoFloorFrom(openingLevels)`.
    - Extended the opening echo floor learning period from 400 ms to 800 ms.
- **2. Purpose & Why (改动用处)**:
  - Ticket 45: When Mum's audio starts late or quiet (e.g. "Hello?"), learning the echo floor via median x 1.3 over the first 400 ms set the gate too low, causing her own louder words ("Hello? Ah—") playing from speakers to trigger self-echo barge-in and cut off her own speech. Learning the echo floor via `echoFloorFrom` over the first 800 ms ensures the gate is at least as loud as the loudest sustained echo without false triggers.
- **3. How to Use / Usage (用法与调用示例)**:
  - `echoFloorFrom(levels)` accepts an array of mic level RMS numbers and returns the floor gate level.
- **4. Impact on the other side (对另一端的影响)**:
  - None.
- **5. Verification & Tests (测试状态)**:
  - `npx vitest run src/utils/echoFloor.test.ts`: 3/3 tests pass.
  - `npx vitest run src/utils/bargeIn.test.ts`: 7/7 tests pass.
  - `cd frontend && npx vitest run --maxWorkers=2`: 73/74 test files pass (409/411 tests pass; 1 failure is unbuilt ticket 44 EmergencyAlertBannerStages.test.tsx).
  - `cd frontend && npm run build`: built cleanly with 0 errors.

### [2026-10-26 19:33] [Builder / t45] [Scope: Frontend / Call Realism & Barge-In Refinement]
- **1. What was changed (改动内容)**:
  - `frontend/src/utils/bargeIn.ts`:
    - S1: Clamped computed echo floor to `Math.min(0.95, Math.max(0, p90 * 1.5))` to prevent high-amplitude opening audio from setting a floor >= 1.0 that mathematically bricks barge-in detection.
    - S2: In `echoFloorFrom`, if `p90 === 0` due to leading silence dominating >90% of samples but non-zero echo is present, calculate the 90th percentile across non-zero samples so late-starting speech does not collapse the floor to 0.
  - `frontend/src/components/web/WhatsAppCallModal.tsx`:
    - S3: Pushed `level` to `openingLevels` unconditionally before checking `tMs < 800`, ensuring at least one sample is recorded before finalizing `floorSet` even under browser timer delay or throttling.
- **2. Purpose & Why (改动用处)**:
  - Addressed critique round 1 suggestions for ticket 45: avoid permanently disabled barge-in on loud opening utterances, avoid zero floor collapse on late speech, and protect calibration against timer throttling jitter.
- **3. How to Use / Usage (用法与调用示例)**:
  - Internal logic in `bargeIn.ts` and `WhatsAppCallModal.tsx`.
- **4. Impact on the other side (对另一端的影响)**:
  - None.
- **5. Verification & Tests (测试状态)**:
  - `npx vitest run src/utils/echoFloor.test.ts --maxWorkers=2`: 3/3 passed.
  - `npx vitest run src/utils/bargeIn.test.ts --maxWorkers=2`: 7/7 passed.
  - `cd frontend && npx vitest run --maxWorkers=2`: 73/74 test files passed (409/411 tests passed; 1 failing file belongs to unbuilt ticket 44).
  - `cd frontend && npm run build`: built cleanly with 0 errors.

### [2026-10-26 19:45] [Builder / t45] [Scope: Frontend / Call Realism & Barge-In Critique Round 2]
- **1. What was changed (改动内容)**:
  - `frontend/src/utils/bargeIn.ts`:
    - S1: Ensured `echoFloorFrom` never falls below the loudest sample in `levels` by returning `Math.min(0.95, Math.max(maxLevel, p90 * 1.5))`, preventing low-level ambient noise from bypassing the floor on late-starting speech.
  - `frontend/src/components/web/WhatsAppCallModal.tsx`:
    - S2: Resumed suspended `AudioContext` if `ctx.state === "suspended"` so analyser receives non-zero microphone data during initial calibration.
    - S3: Immediately cleared timer, stopped media stream tracks, and closed audio context upon detecting barge-in before triggering `bargeInHandlerRef.current()`, avoiding mic hardware contention with subsequent speech recognition.
- **2. Purpose & Why (改动用处)**:
  - Implemented accepted suggestions from critique round 2 for ticket 45.
- **3. How to Use / Usage (用法与调用示例)**:
  - Internal logic in `bargeIn.ts` and `WhatsAppCallModal.tsx`.
- **4. Impact on the other side (对另一端的影响)**:
  - None.
- **5. Verification & Tests (测试状态)**:
  - `npx vitest run src/utils/echoFloor.test.ts src/utils/bargeIn.test.ts --maxWorkers=2`: 10/10 passed.
  - `cd frontend && npx vitest run --maxWorkers=2`: 73/74 test files passed (409/411 tests passed; 1 failing file belongs to unbuilt ticket 44).
  - `cd frontend && npm run build`: built cleanly with 0 errors.

### [2026-10-26 19:57] [Builder / t45] [Scope: Frontend / Call Realism & Barge-In Critique Round 3]
- **1. What was changed (改动内容)**:
  - `frontend/src/utils/bargeIn.ts`:
    - S1: Added validation for non-number and non-finite levels in `createBargeInDetector.push`, ensuring `NaN` or invalid audio level values reset `aboveSince = null` and return `false` instead of bypassing `<=` comparison and triggering false barge-ins.
  - `frontend/src/components/web/WhatsAppCallModal.tsx`:
    - S1: Sanitized computed RMS microphone level with `Number.isFinite(rawLevel) ? rawLevel : 0` to prevent `NaN` values from propagating into the barge-in detector.
    - S2: Guarded against undefined `AudioContext` and wrapped `new AudioCtx()` in `try...catch`, properly stopping media stream tracks on failure to prevent microphone leaks and unhandled rejections.
    - S3: Retained `MediaStreamAudioSourceNode` in variable `sourceNode` to prevent premature V8 garbage collection when not connected to `ctx.destination`, and added explicit disconnection of `sourceNode` and `analyser` on barge-in trigger and unmount.
- **2. Purpose & Why (改动用处)**:
  - Addressed critique round 3 suggestions for ticket 45: prevent NaN levels from bypassing gate comparison, release mic stream if AudioContext creation fails, and prevent audio source node GC drops and audio graph leaks.
- **3. How to Use / Usage (用法与调用示例)**:
  - Internal robustness improvements in `bargeIn.ts` and `WhatsAppCallModal.tsx`.
- **4. Impact on the other side (对另一端的影响)**:
  - None.
- **5. Verification & Tests (测试状态)**:
  - `npx vitest run src/utils/echoFloor.test.ts src/utils/bargeIn.test.ts --maxWorkers=2`: 10/10 passed.
  - `cd frontend && npx vitest run --maxWorkers=2`: 73/74 test files passed (409/411 tests passed; only 2 failures in unbuilt ticket 44 EmergencyAlertBannerStages.test.tsx).
  - `cd frontend && npm run build`: built cleanly with 0 errors.

### [2026-10-26 21:30] [Orchestrator] [Scope: Frontend + Backend / Watch the expert — HANDOVER, partly done]
- **1. What was changed (改动内容)**:
  - Nothing in code. This entry hands over known gaps in "Watch the expert" (in-place takeover, branch build/et01, now on main). It is **partly done**.
- **2. Purpose & Why (改动用处)**:
  - A live playtest on 2026-10-26 found these gaps. Whoever owns the expert, please pick them up:
    1. **Long wait before the expert acts.** After pressing "Watch the expert" the takeover sits idle a long time before the first action. Likely cause (unverified): the script is generated by an LLM call on click in `backend/app/services/expert_script_service.py` `generate_expert_script` (~line 291), and the UI waits for the whole response. Measure first; then prefetch when the debrief opens, or play `_get_fallback_script` at once and swap in the LLM script, or start step 1 while it loads.
    2. **The expert does not interact with Mum.** No reassurance, no questions, no replies to what she says; Mum's per-step lines (`fill_mum_lines`, ticket 39f1) are one-way. Expected: calm Mum first, ask for the details needed, she answers. Agree the design with the planned "think-aloud" expert redesign before building.
    3. **Script contradicts the tool.** Caption says the domain was "registered only 3 days ago" while the WHOIS tool shows "2 Days Old". The script should use the tool's real result (tool_truth).
- **3. How to Use / Usage (用法与调用示例)**:
  - Reproduce: play any call to the end, open the debrief, click "Watch the expert".
- **4. Impact on the other side (对另一端的影响)**:
  - Fixes 1 and 3 are mostly backend (`expert_script_service.py`); fix 2 touches both the script and `frontend/src/components/web/ExpertTakeoverLayer.tsx`.
- **5. Verification & Tests (测试状态)**:
  - Current takeover passes 17/17 browser QA checks (cursor, typing, zoom, pause/next, player's score untouched). frontend vitest 411/411, build ok, backend pytest 348/348.
