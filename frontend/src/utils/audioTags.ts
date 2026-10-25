// Ticket 12 (call-realism): ElevenLabs v3 audio tags such as [gasps] or [crying].
// Tags are kept in the text sent to ElevenLabs, but hidden from screens and from Web Speech.

const AUDIO_TAG_RE = /\[([a-z]+(?: [a-z]+)?)\]/g;

/** Remove [word] or [two words] audio tags (lowercase, max 20 chars inside). Other brackets stay. */
export function stripAudioTags(text: string): string {
  return text
    .replace(AUDIO_TAG_RE, (match: string, inner: string) => (inner.length <= 20 ? "" : match))
    .replace(/ {2,}/g, " ")
    .trim();
}
