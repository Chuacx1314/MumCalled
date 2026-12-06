// Ticket 12 (call-realism): ElevenLabs v3 audio tags such as [gasps] or [crying].
// Tags are kept in the text sent to ElevenLabs, but hidden from screens and from Web Speech.

const AUDIO_TAG_RE = /\[([a-z]+(?: [a-z]+)?)\]/g;
const TOOL_DIRECTIVE_RE = /\[(?:set_mood|reveal_fact|send_sms|end_call|take_action)\b[^\]]*\]/gi;
const STAGE_CUE_RE = /\[(?:panicked|anxious|calmer|calm|gasps|sighs|crying|whispers|sniffles|relieved)\]/gi;

/** Remove audio tags and leaked tool-directive brackets while leaving normal brackets (e.g. Ref [A1234]) intact. */
export function stripAudioTags(text: string): string {
  return text
    .replace(TOOL_DIRECTIVE_RE, "")
    .replace(STAGE_CUE_RE, "")
    .replace(AUDIO_TAG_RE, (match: string, inner: string) => (inner.length <= 20 ? "" : match))
    .replace(/ {2,}/g, " ")
    .trim();
}
