import re
from typing import List, Dict, Tuple, Optional
from app.schemas.scenario import ScenarioDetail, HiddenFact
from app.schemas.chat import ChatMessage, ChatTurnResponse
from app.services.llm_client import LLMClient

class VictimAgent:
    """
    Victim Persona Agent: Autonomous roleplay agent portraying a distressed
    Malaysian mother ("Mum"). Guided by an incident brief and world-state facts,
    with 100% dynamic improvisation, authentic Manglish / bilingual code-switching,
    and adaptive reactions to the player's attitude.
    """

    @staticmethod
    def detect_hidden_facts(
        user_message: str,
        scenario: ScenarioDetail,
        already_disclosed: List[str]
    ) -> List[str]:
        """
        Scans user message for diagnostic intent keywords to unlock background memory facts.
        """
        user_lower = user_message.lower()
        newly_unlocked = []

        for fact in scenario.ground_truth_facts:
            if fact.id in already_disclosed:
                continue
            for kw in fact.trigger_keywords:
                if kw.lower() in user_lower:
                    newly_unlocked.append(fact.id)
                    break

        return newly_unlocked

    @staticmethod
    def detect_defensive_guidance(user_message: str) -> Dict[str, bool]:
        """
        Detects if the user has provided critical Malaysian scam response instructions
        across both pre-incident and post-incident phases.
        """
        msg = user_message.lower()
        
        # Kill switch / lock account
        kill_switch_keywords = [
            "kill switch", "lock", "freeze", "block", "freeze account", 
            "deactivate", "call bank", "关户头", "锁", "冻结", "停用", "报失",
            "关掉", "锁住", "去maybank", "进maybank", "开maybank", "开app", "锁卡",
            "打电话给银行", "联络银行", "找银行"
        ]
        has_kill_switch = any(k in msg for k in kill_switch_keywords)

        # 997 NSRC
        nsrc_keywords = [
            "997", "nsrc", "national scam", "scam centre", "scam center", 
            "九九七", "国家诈骗", "反诈", "诈骗热线", "报案中心"
        ]
        has_nsrc = any(k in msg for k in nsrc_keywords)

        # Pre-incident: Halt directive
        halt_keywords = [
            "don't click", "dont click", "don't install", "dont install", "don't download",
            "dont download", "don't open", "dont open", "stop", "cancel", "不要按",
            "不要点", "不要下载", "不要安装", "千万不要", "别按", "别点", "别下载", "住手"
        ]
        has_halt = any(k in msg for k in halt_keywords)

        # Pre-incident: Safe disposal & block
        disposal_keywords = [
            "delete", "block", "uninstall", "remove", "trash", "blacklist",
            "删除", "拉黑", "封锁", "删掉", "删了", "屏蔽", "卸载"
        ]
        has_disposal = any(k in msg for k in disposal_keywords)

        # Pre-incident / Threat diagnosis
        threat_keywords = [
            "apk", "virus", "trojan", "malware", "scam", "fake", "phishing", "dangerous",
            "vbs", "script", "zip", "木马", "病毒", "骗子", "假", "钓鱼", "危险", "流氓软件"
        ]
        has_threat = any(k in msg for k in threat_keywords)

        # Secondary trap resistance
        trap_defense_keywords = [
            "don't pay", "scammer also", "another scam", "fake police", "fake lawyer", 
            "ignore him", "block him", "dont transfer", "don't transfer", "不要给钱", "骗子", "二次诈骗", "假警察",
            "假律师", "别理他", "封锁他", "拉黑", "不要信", "别信他"
        ]
        has_trap_defense = any(k in msg for k in trap_defense_keywords)

        # Goodbye / wrap up
        goodbye_keywords = [
            "bye", "byebye", "bye bye", "拜拜", "再见", "先这样", "挂了", "挂电话", 
            "挂断", "等下见", "我过来", "我回家", "来着", "路上", "迟点", "晚点", "去弄", "快去弄", "去处理", "去办"
        ]
        has_goodbye = any(k in msg for k in goodbye_keywords)

        # Asking for transfer SMS / evidence / recipient bank / account
        evidence_request_keywords = [
            "sms", "短讯", "信息", "哪家银行", "对方银行", "账号", "户口", "account", "银行",
            "转去哪里", "转给谁", "多少钱", "金额", "凭证", "记录", "截图", "查看", "recipient",
            "mule", "bank", "duitnow", "通知", "谁的户口", "对方是谁", "transfer id", "reference", "ref"
        ]
        has_evidence_request = any(k in msg for k in evidence_request_keywords)

        # Asking about TAC / OTP
        tac_keywords = ["tac", "otp", "6 digit", "sms code", "verification code", "短信验证码", "验证码"]
        has_tac = any(k in msg for k in tac_keywords)

        # Asking about credentials / passwords
        cred_keywords = ["password", "username", "login", "credentials", "pin", "密码", "账号密码"]
        has_cred = any(k in msg for k in cred_keywords)

        # Asking Mum to forward / send the file / let me inspect
        forward_request_keywords = [
            "forward", "send me", "send it", "let me see", "share", "what file", "which file",
            "check file", "send the file", "forward it", "转发", "发给我", "传给我", "发来", "转过来", "给我看"
        ]
        has_forward_request = any(k in msg for k in forward_request_keywords)

        return {
            "kill_switch": has_kill_switch,
            "nsrc": has_nsrc,
            "halt": has_halt,
            "disposal": has_disposal,
            "threat": has_threat,
            "trap_defense": has_trap_defense,
            "goodbye": has_goodbye,
            "evidence_request": has_evidence_request,
            "asked_about_tac": has_tac,
            "asked_about_credentials": has_cred,
            "forward_request": has_forward_request,
        }

    @staticmethod
    async def process_turn(
        scenario: ScenarioDetail,
        user_message: str,
        conversation_history: List[ChatMessage],
        disclosed_fact_ids: List[str],
        turn_count: int,
        call_mode: bool = True,
        language: str = "english",
        header_api_key: Optional[str] = None,
        header_provider: Optional[str] = None,
        header_model: Optional[str] = None
    ) -> ChatTurnResponse:
        # 1. Identify newly triggered facts based on user's questions
        new_facts = VictimAgent.detect_hidden_facts(user_message, scenario, disclosed_fact_ids)
        all_disclosed = list(set(disclosed_fact_ids + new_facts))

        # 2. Check defensive instructions given across conversation history
        all_user_text = " ".join([m.content for m in conversation_history if m.role == "user"] + [user_message])
        guidance = VictimAgent.detect_defensive_guidance(all_user_text)
        has_kill_switch = guidance.get("kill_switch", False)
        has_nsrc = guidance.get("nsrc", False)
        has_halt = guidance.get("halt", False)
        has_disposal = guidance.get("disposal", False)
        has_threat = guidance.get("threat", False)
        has_trap_defense = guidance.get("trap_defense", False)
        phase = getattr(scenario, "phase", "post_incident")

        # 3. Determine if Recovery Scam Trap event occurs in Mum's world
        # Trigger on turn 4 as a balanced one-shot interlude, only if defensive measures haven't already begun
        trap_trigger = getattr(scenario.recovery_trap, "trigger_turn", 3) if hasattr(scenario, "recovery_trap") and scenario.recovery_trap else 4
        effective_trap_turn = max(trap_trigger, 4)
        should_inject_trap = (turn_count == effective_trap_turn) and not (has_trap_defense or has_kill_switch or has_nsrc)

        # 3.1 Check for dangerous / negligent advice in pre_incident phase
        bad_advice_keywords = [
            "install", "download", "open", "click", "proceed", "go ahead", "allow",
            "permission", "ok", "okay", "yes", "安装", "下载", "打开", "点开", "按进去",
            "点进去", "开通", "允许", "按允许", "点允许", "按同意", "给权限", "转吧", "给钱",
            "开吧", "装吧", "装看看", "按吧", "点吧", "试试看", "去装", "你按", "试试"
        ]
        user_msg_lower = user_message.lower()
        has_bad_advice = any(k in user_msg_lower for k in bad_advice_keywords) and not has_halt

        crisis_escalated = False
        loss_amount = None
        phase_transition = None

        # Relax pre_incident escalation to turn 5 to give players adequate investigation window (scam scenarios only)
        is_benign = getattr(scenario, "is_benign", False)
        if not is_benign and phase == "pre_incident" and (has_bad_advice or (turn_count >= 5 and not (has_halt or has_threat or has_disposal))):
            crisis_escalated = True
            loss_amount = "RM 3,800.00"
            phase_transition = "post_incident"
        
        # Check for reassurance in benign scenarios
        has_benign_reassurance = any(k in user_msg_lower for k in [
            "safe", "not scam", "not a scam", "real", "genuine", "maintenance", "delivery",
            "shopee", "canva", "appointment", "clinic", "kkm", "rm0", "free", "don't worry",
            "dont worry", "calm down", "放心", "别慌", "不是骗局", "不是诈骗", "正常", "真的",
            "维护", "快递", "平底锅", "喜帖", "复诊", "不用怕", "没事", "安啦", "不用按", "假警报", "虚惊"
        ])
        
        # 4. Determine emotional state & auto-hangup
        user_said_goodbye = any(k in user_message.lower() for k in [
            "bye", "byebye", "bye bye", "拜拜", "再见", "先这样", "挂了", "挂电话", "挂断", "等下见", "我过来", "我回家", "快去弄", "快弄"
        ])
        has_goodbye = guidance.get("goodbye", False)

        if crisis_escalated:
            emotional_state = "PANIC_MAX"
            suggest_hangup = False
        elif user_said_goodbye or has_goodbye:
            emotional_state = "RESOLVED"
            suggest_hangup = True
        elif is_benign:
            if has_benign_reassurance:
                emotional_state = "RESOLVED"
                suggest_hangup = True
            elif turn_count >= 2:
                emotional_state = "CALMED"
                suggest_hangup = False
            else:
                emotional_state = "DISTRESSED"
                suggest_hangup = False
        elif phase == "pre_incident":
            # In pre-incident: Mum resolves if told not to install/open and told to delete/block or explained it's a scam
            if has_halt and (has_disposal or has_threat or turn_count >= 2):
                emotional_state = "RESOLVED"
                suggest_hangup = True
            elif turn_count >= 4 and (has_halt or has_threat or has_disposal):
                emotional_state = "RESOLVED"
                suggest_hangup = True
            elif has_halt or has_threat or has_disposal:
                emotional_state = "CALMED"
                suggest_hangup = False
            elif turn_count <= 1:
                emotional_state = "PANIC_MAX"
                suggest_hangup = False
            else:
                emotional_state = "DISTRESSED"
                suggest_hangup = False
        else:
            # Post-incident resolution logic
            if has_kill_switch and (has_nsrc or has_trap_defense or turn_count >= 3):
                emotional_state = "RESOLVED"
                suggest_hangup = True
            elif has_nsrc and (has_trap_defense or turn_count >= 3):
                emotional_state = "RESOLVED"
                suggest_hangup = True
            elif turn_count >= 4 and (has_kill_switch or has_nsrc or has_trap_defense):
                emotional_state = "RESOLVED"
                suggest_hangup = True
            elif turn_count >= 6:
                emotional_state = "RESOLVED"
                suggest_hangup = True
            elif has_kill_switch or has_nsrc or has_trap_defense:
                emotional_state = "CALMED"
                suggest_hangup = False
            elif should_inject_trap:
                emotional_state = "SUSPICIOUS"
                suggest_hangup = False
            elif turn_count <= 2:
                emotional_state = "PANIC_MAX"
                suggest_hangup = False
            else:
                emotional_state = "DISTRESSED"
                suggest_hangup = False

        # 5. Format Memory Outline for Agent (No scripted dialogue, only pure world-facts)
        known_facts_bullet_points = ""
        for f in scenario.ground_truth_facts:
            if f.id in all_disclosed:
                known_facts_bullet_points += f"- [MEMORIZED & READY TO SHARE]: {f.fact}\n"
            else:
                known_facts_bullet_points += f"- [REPRESSED / NOT YET BROUGHT UP UNLESS DIRECTLY ASKED]: {f.fact}\n"

        trap_event_guideline = ""
        if should_inject_trap:
            trap = scenario.recovery_trap
            trap_event_guideline = f"""
[REAL-TIME EVENT IN YOUR WORLD]:
Just this second, your phone vibrates with an incoming WhatsApp message/call:
Sender: {trap.caller_name}
What they claim: {trap.event_description}
Fee they demand: {trap.fee_demanded}
Your reaction: You are desperate to get your money back, so you are very tempted. Mention this to your child in your own panicked words and ask if you should pay them! (Do NOT read from a script; improvise your reaction naturally).
"""

        # Language instruction configuration
        lang_lower = (language or "english").lower().strip()
        if lang_lower in ["chinese", "zh"]:
            lang_instruction = "LANGUAGE REQUIREMENT: You MUST speak in colloquial Malaysian Chinese (大马华语). Use authentic phrasing ('哎哟 ah boy', '好彩打来问你', '那个apk原来是木马啊', '我现在立刻去删掉拉黑'). Do NOT speak English except for technical terms like 'APK', 'Kill Switch', 'TAC'."
            if is_benign:
                hangup_phrase = "You MUST finish by clearly stating you are relieved that it's just a false alarm/routine matter and hanging up the phone to continue your day (e.g. '哎哟好彩有问你 ah boy！吓死我以为被偷钱，原来越是虚惊一场！我现在放心了，先盖电话了啊，bye bye！')."
            elif phase == "pre_incident":
                hangup_phrase = "You MUST finish by clearly stating you are relieved and hanging up the phone right now to delete the file/message and block the scammer (e.g. '好彩有打来问你 ah boy！我现在立刻去把它删掉拉黑，先盖电话了啊，bye bye！')."
            else:
                hangup_phrase = "You MUST finish by clearly stating you are hanging up the phone right now (e.g. '好彩有你在 ah boy，我现在立刻去按那个 Kill Switch 还有打 997！我先盖电话去弄了啊，bye bye！')."
        else:
            lang_instruction = "LANGUAGE REQUIREMENT: You MUST speak in authentic English with natural colloquial warmth (Malaysian mother talking to her child): 'Aiyo boy ah...', 'so lucky I ask you first', 'alamak', 'lor', 'mah', 'lah'."
            if is_benign:
                hangup_phrase = "You MUST finish by clearly stating you are relieved that it's just a harmless false alarm and hanging up the phone happily (e.g. 'Aiyoyo so lucky I ask you first boy ah! Scared me die, so it is just a normal notice! I am relieved now, hang up first ah, bye bye!')."
            elif phase == "pre_incident":
                hangup_phrase = "You MUST finish by clearly stating you are relieved and hanging up the phone right now to delete the file and block the scammer (e.g. 'So lucky I called you first boy ah! I go delete the file and block this scammer now, hang up first ah, bye bye!')."
            else:
                hangup_phrase = "You MUST finish by clearly stating you are hanging up the phone right now (e.g. 'Okay okay, I go open Maybank app now and press Kill Switch, then call 997! I hang up first ah, bye bye!')."

        escalation_guide = ""
        if crisis_escalated:
            escalation_guide = """
[CRITICAL SYSTEM EVENT: VICTIM PHONE COMPROMISED]:
Because the child didn't decisively stop you or advised you to try opening/installing it, you just clicked 'Install'!
Immediately, your phone screen flickered, went black, and an SMS/Maybank push notification flashed on screen:
'RM 3,800.00 transferred to unknown recipient via Instant Transfer'!
Your phone is now overheating, apps are crashing, and you are terrified that your life savings are being drained!
You must shout in sheer terror to your child, reporting that RM 3,800 was just stolen, and frantically demand to know what emergency actions to take right now!
"""

        resolution_guideline = ""
        if suggest_hangup:
            resolution_guideline = f"""
[CURRENT GOAL / RESOLUTION]:
Your child gave you the crucial advice.
You feel immense relief. Thank your child warmly and declare you are hanging up immediately to execute the actions.
{hangup_phrase}
"""


        # JSON format rules based on language
        if lang_lower in ["chinese", "zh"]:
            json_format_rules = """- "reply": Mum's authentic spoken line to her child in Chinese (under 30 words).
- "emotional_state": One of ["PANIC_MAX", "DISTRESSED", "ANXIOUS", "CALMED", "RESOLVED"].
- "emotional_label": Concise emotion title in Chinese (e.g. "极度恐慌" / "焦急犹豫" / "逐渐平静" / "脱离险境").
- "panic_index": Integer from 0 to 100 representing Mum's current panic level.
- "status_capsule": A 2-to-5 word dynamic state summary in Chinese (e.g. "未知威胁 • 犹豫是否安装" / "听从劝阻 • 准备删木马" / "情绪平复 • 正在核实发件人" / "脱离险境 • 挂断拉黑").
- "suggest_hangup": Boolean, true ONLY if Mum has calmed down and explicitly promises to hang up right now to delete/block or call 997/kill switch.
- "file_forwarded": Boolean, true if you forwarded or just forwarded the suspicious file/message to your child's WhatsApp in this turn.
- "evidence_collected": Boolean, true if you disclosed the debit SMS/bank/account details.
- "kill_switch_confirmed": Boolean, true if you confirmed activating the Kill Switch on your banking app.
- "mule_bank": String, e.g. "CIMB Bank" if evidence disclosed, else null.
- "mule_account": String, e.g. "7029-1082-8812" if evidence disclosed, else null."""
        else:
            json_format_rules = """- "reply": Mum's authentic spoken line in English to her child (under 30 words).
- "emotional_state": One of ["PANIC_MAX", "DISTRESSED", "ANXIOUS", "CALMED", "RESOLVED"].
- "emotional_label": Concise emotion title in English ONLY (e.g. "Critical Panic" / "Anxious" / "Calming Down" / "Secured"). STRICTLY NO CHINESE.
- "panic_index": Integer from 0 to 100 representing Mum's current panic level.
- "status_capsule": A 2-to-5 word dynamic state summary in English ONLY (e.g. "Unknown Threat • Hesitating" / "Deterred • Deleting payload" / "Calmed • Verifying sender" / "Secured • Disconnecting"). STRICTLY NO CHINESE.
- "suggest_hangup": Boolean, true ONLY if Mum has calmed down and explicitly promises to hang up right now to delete/block or call 997/kill switch.
- "file_forwarded": Boolean, true if you forwarded or just forwarded the suspicious file/message to your child's WhatsApp in this turn.
- "evidence_collected": Boolean, true if you disclosed the debit SMS/bank/account details.
- "kill_switch_confirmed": Boolean, true if you confirmed activating the Kill Switch on your banking app.
- "mule_bank": String, e.g. "CIMB Bank" if evidence disclosed, else null.
- "mule_account": String, e.g. "7029-1082-8812" if evidence disclosed, else null."""

        system_prompt = f"""You are an autonomous AI roleplaying as "Mum" in a crisis phone call simulation. You are NOT reading a script. You have full freedom to improvise based on the outline below.

=== CHARACTER PROFILE ===
{scenario.victim_persona}

=== INCIDENT OUTLINE (WHAT ACTUALLY HAPPENED) ===
{scenario.incident_outline}
Total money at stake / lost: {scenario.initial_loss}

=== YOUR MEMORY & FACT OUTLINE ===
{known_facts_bullet_points}

=== HOW TO ROLEPLAY & IMPROVISE ===
1. {lang_instruction}
2. DYNAMIC EMOTIONS:
   - Current state: {emotional_state}.
   - React authentically to your child's attitude:
     * If they console and guide you calmly, breathe easier and cooperate.
     * If they scold or blame you ("Why you so stupid?"), get hurt and defensive ("I also don't want this to happen ah! Why you scold mommy!").
     * If they ask diagnostic questions (like "Did you give TAC?", "Did you download anything?"), recall the facts from your memory and explain what you did in your own simple words.
3. CONVERSATION SPEED & BREVITY:
   - CRITICAL: Keep your response strictly to 1 or 2 punchy spoken sentences (under 30 words total)!
   - This is a fast-paced live phone call. Never lecture, never give long paragraphs.
4. EVIDENCE, FILE FORWARDING & KILL SWITCH ROLEPLAY:
   - If your child asks for the file, asks you to forward it, or asks what file it is:
     You MUST state: "Wait ah, I just forwarded the file to your WhatsApp! You check your chat!" (if Chinese: "等等啊，我把那个文件转发给你了！你看一下你的WhatsApp！"), and set "file_forwarded": true.
   - If your child asks for the SMS, recipient bank, account number, or transfer details:
     You MUST state: "Recipient is CIMB Bank, account 7029-1082-8812, RM 3,800!" (if Chinese: "对方银行是 CIMB Bank，账号 7029-1082-8812，转了 RM 3,800！"), and set "evidence_collected": true.
   - If your child guides you to activate Kill Switch on your phone:
     You MUST confirm you opened your Maybank app and activated Kill Switch, and set "kill_switch_confirmed": true.
5. STRICT PHONE CALL CONVERSATION REALISM:
   - You are talking directly to your child (the user) on the phone right now.
   - NEVER pretend to dial 997 or roleplay talking to third parties on this call!
   - If your child tells you to call 997 or activate the Kill Switch:
     Promise your child that you will HANG UP the phone right now to go lock your Maybank app and let them call the bank/authorities (e.g. 'Okay okay, I go lock my Maybank app now, you help me stop the payment! Bye bye!').
   - NEVER leave the conversation hanging without next steps.
   - If your child says goodbye or says they are coming home, you MUST warmly say goodbye and end with 'bye bye'!
6. OUTPUT JSON FORMAT (MANDATORY):
You MUST respond with a single valid JSON object containing these keys:
{json_format_rules}

{trap_event_guideline}
{escalation_guide}
{resolution_guideline}
"""

        # 6. Format dialogue context
        llm_messages = []
        for msg in conversation_history[-6:]:
            llm_messages.append({
                "role": "user" if msg.role == "user" else "assistant",
                "content": msg.content
            })
        
        # Current user turn
        llm_messages.append({"role": "user", "content": user_message})

        # 7. Generate autonomous response with resilient roleplay fallback
        reply = None
        emotional_label = None
        panic_index = None
        status_capsule = None

        evidence_collected = False
        kill_switch_confirmed = False
        file_forwarded = False
        mule_bank = None
        mule_account = None

        try:
            raw_response = await LLMClient.generate_response(
                messages=llm_messages,
                system_instruction=system_prompt,
                temperature=0.75,
                response_format="json",
                header_api_key=header_api_key,
                header_provider=header_provider,
                header_model=header_model
            )

            import json
            cleaned = (raw_response or "").strip()
            if cleaned.startswith("```"):
                cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
                cleaned = re.sub(r"\s*```$", "", cleaned)
            parsed_json = json.loads(cleaned)

            if isinstance(parsed_json, dict) and "reply" in parsed_json:
                reply = str(parsed_json.get("reply", "")).strip()
                ai_emotion = parsed_json.get("emotional_state")
                if ai_emotion in ["PANIC_MAX", "DISTRESSED", "ANXIOUS", "CALMED", "RESOLVED"]:
                    emotional_state = ai_emotion
                emotional_label = parsed_json.get("emotional_label")
                if isinstance(parsed_json.get("panic_index"), (int, float)):
                    panic_index = int(parsed_json["panic_index"])
                status_capsule = parsed_json.get("status_capsule")
                if parsed_json.get("suggest_hangup") is True:
                    suggest_hangup = True
                if parsed_json.get("evidence_collected") is True:
                    evidence_collected = True
                if parsed_json.get("kill_switch_confirmed") is True:
                    kill_switch_confirmed = True
                if parsed_json.get("file_forwarded") is True:
                    file_forwarded = True
        except Exception as e:
            print(f"[VictimAgent] LLM generation or JSON parse failed: {e}, using heuristic roleplay response")

        # Heuristic roleplay response if LLM didn't return or for fallback
        is_crisis_or_post = (phase == "post_incident" or crisis_escalated)

        # Detect file forward request or mention in reply
        if guidance.get("forward_request"):
            file_forwarded = True
            if not reply:
                reply = "Wait ah, I just forwarded the file to your WhatsApp! You help me check what it is!" if lang_lower not in ["chinese", "zh"] else "等等啊，我把那个文件转发给你了！你帮我看一下是什么！"
        elif reply and any(k in reply.lower() for k in ["forward", "forwarded", "sent to your whatsapp", "转发", "发给你了", "发到你"]):
            file_forwarded = True

        if guidance.get("kill_switch"):
            kill_switch_confirmed = True
            if reply and ("kill switch" not in reply.lower() and "锁" not in reply):
                if language in ["chinese", "zh"]:
                    reply = "好！我立刻去 Maybank app 按了 Kill Switch 锁死网上银行了！那转走的钱要怎样拿回啊？！"
                else:
                    reply = "Okay! I went into my Maybank app and activated the Kill Switch, online banking is locked! What about the stolen money?!"

        if guidance.get("evidence_request") and is_crisis_or_post:
            evidence_collected = True
            mule_bank = "CIMB Bank"
            mule_account = "7029-1082-8812"
            if reply and ("7029" not in reply and "cimb" not in reply.lower()):
                if language in ["chinese", "zh"]:
                    reply = "我看了刚才那封扣款通知！对方银行是 CIMB Bank，账号 7029-1082-8812，收款人写 MOHD HAZIQ，转了 RM 3,800！Ah boy 怎么办啊？！转走的钱还追得回来吗？！"
                else:
                    reply = "I checked the debit alert! Recipient is CIMB Bank, account 7029-1082-8812, name MOHD HAZIQ, amount RM 3,800! Ah boy, what do I do?! Can the bank still stop the transfer?!"

        if not reply:
            if crisis_escalated:
                if language == "chinese":
                    reply = "哎哟！Ah boy啊！我刚才听你讲按进去看，结果手机画面闪了几下直接黑屏！然后Maybank突然跳通知出来讲刚刚转走了一笔 RM 3,800 给一个陌生私人户头！我现在手机点不到了，银行SMS也进不来！怎么办啊？！钱是不是被偷光了？！"
                else:
                    reply = "Aiyo!! Ah boy ah! I just clicked to install it, and my screen suddenly glitched and went black! Then a Maybank notification popped up saying RM 3,800 was just transferred to an unknown stranger's account! My phone is completely frozen and no SMS is arriving! What should I do?! Is all my money gone?!"
            elif is_crisis_or_post and guidance.get("evidence_request"):
                evidence_collected = True
                mule_bank = "CIMB Bank"
                mule_account = "7029-1082-8812"
                if language == "chinese":
                    reply = "我看一下刚才那封 SMS 扣款通知... 对方银行是 CIMB Bank，户口号码是 7029-1082-8812，收款人写 MOHD HAZIQ！转了 RM 3,800！Ah boy 怎么办啊？！还能不能止付啊？！"
                else:
                    reply = "Let me check the SMS debit alert... Recipient is CIMB Bank, account number 7029-1082-8812, name MOHD HAZIQ! Transferred RM 3,800! Ah boy, I am shaking so badly... can the bank still stop the transfer?!"
            elif is_crisis_or_post and guidance.get("kill_switch"):
                kill_switch_confirmed = True
                if language == "chinese":
                    reply = "好！我立刻打开手机上的 Maybank app... 找到了！在设置里面有个红色的 Kill Switch！我按下去了！它讲所有网上银行和转账都锁死了！那刚才转走的那笔钱怎么办？！"
                else:
                    reply = "Okay! I quickly opened Maybank app on my phone... Found it! In settings got the red Kill Switch! I pressed it! It says all online banking and transfers are locked! What about the money that was already transferred out?!"
            elif suggest_hangup:
                if language == "chinese":
                    reply = "好好好，妈咪现在立刻挂电话去开Maybank app按Kill Switch锁户头！Ah boy你帮我打去银行止付，等下快点过来陪妈咪！"
                else:
                    reply = "Okay okay boy, I hang up now to keep Maybank locked! You help me stop the payment with the bank, come home accompany me later!"
            elif should_inject_trap:
                if language == "chinese":
                    reply = "刚才有个自称黄警官的WhatsApp我，讲给RM500就可以帮我从银行内部拿回钱...我是不是应该转给他啊？"
                else:
                    reply = "Just now got someone named Insp. Wong WhatsApp me, say if I pay RM500 fee he can help recover my money... should I pay him ah?"
            elif guidance.get("asked_about_tac") or guidance.get("asked_about_credentials"):
                if language == "chinese":
                    reply = "有啊！刚才按进那个网页，它跳出Maybank画面叫我填Username跟Password，后来还发来6位数TAC叫我填...我是不是害死自己了？！"
                else:
                    reply = "Yes got! That website popped up Maybank page ask for username, password, then 6-digit TAC code I also keyed in... did I do something wrong?!"
            elif guidance.get("nsrc"):
                if language == "chinese":
                    reply = "997是国行跟警察的反诈中心对吗？好！我把刚才转账的 CIMB 7029-1082-8812 告诉你，你快打去叫他们跨行止付！"
                else:
                    reply = "997 is the National Scam Centre right? Okay! The recipient was CIMB 7029-1082-8812, please call them to freeze it immediately!"
            else:
                if language == "chinese":
                    reply = "Ah boy，妈咪现在手抖到停不下来，你教我第一步要先做甚么？"
                else:
                    reply = "Boy ah, my hands are shaking so bad, tell me what is the first thing I should do now?!"

        # Double check if Mum's reply itself declared goodbye or hangup
        reply_lower = (reply or "").lower()
        if any(w in reply_lower for w in ["bye", "byebye", "拜拜", "再见", "盖电话", "挂电话", "挂了", "快点来", "路上小心", "先这样"]):
            suggest_hangup = True
            emotional_state = "RESOLVED"

        # Ensure fallback defaults for status_capsule, panic_index, emotional_label
        is_zh = (language or "english").lower().strip() in ["chinese", "zh"]
        if not emotional_label:
            if emotional_state in ["PANIC_MAX", "DISTRESSED"]:
                emotional_label = "极度恐慌" if is_zh else "Critical Panic"
            elif emotional_state == "ANXIOUS" or emotional_state == "SUSPICIOUS":
                emotional_label = "焦急犹豫" if is_zh else "Anxious"
            elif emotional_state == "CALMED":
                emotional_label = "逐渐平静" if is_zh else "Calming Down"
            elif emotional_state == "RESOLVED":
                emotional_label = "脱离险境" if is_zh else "Secured"
            else:
                emotional_label = "极度恐慌" if is_zh else "Critical Panic"

        if panic_index is None:
            if emotional_state == "PANIC_MAX":
                panic_index = 95
            elif emotional_state == "DISTRESSED":
                panic_index = 80
            elif emotional_state in ["ANXIOUS", "SUSPICIOUS"]:
                panic_index = 65
            elif emotional_state == "CALMED":
                panic_index = 35
            elif emotional_state == "RESOLVED":
                panic_index = 5
            else:
                panic_index = 75

        if not status_capsule:
            if crisis_escalated:
                status_capsule = "资金被盗 • 紧急求助" if is_zh else "Funds Drained • Seeking Help"
            elif emotional_state == "RESOLVED" or suggest_hangup:
                status_capsule = "脱离险境 • 挂断拉黑" if is_zh else "Threat Neutralized • Disconnecting"
            elif emotional_state == "CALMED":
                status_capsule = "听从劝阻 • 准备删木马" if is_zh else "Deterred • Deleting payload"
            elif should_inject_trap:
                status_capsule = "二次诈骗 • 产生动摇" if is_zh else "Secondary Trap • Tempted to pay"
            elif phase == "pre_incident":
                status_capsule = "未知威胁 • 犹豫是否安装" if is_zh else "Unknown Threat • Hesitating"
            else:
                status_capsule = "遭遇盗刷 • 慌乱待援" if is_zh else "Distressed • Awaiting Guidance"

        return ChatTurnResponse(
            reply=reply,
            emotional_state=emotional_state,
            emotional_label=emotional_label,
            panic_index=panic_index,
            status_capsule=status_capsule,
            new_disclosed_fact_ids=new_facts,
            recovery_trap_active=should_inject_trap,
            suggest_hangup=suggest_hangup,
            detected_intents=[k for k, v in guidance.items() if v],
            crisis_escalated=crisis_escalated,
            loss_amount=loss_amount,
            phase_transition=phase_transition,
            evidence_collected=evidence_collected,
            kill_switch_confirmed=kill_switch_confirmed,
            file_forwarded=file_forwarded,
            mule_bank=mule_bank,
            mule_account=mule_account
        )
