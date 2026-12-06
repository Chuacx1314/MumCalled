import {
  fetchExpertScript,
  type CallEventItem,
  type ExpertScriptResponse,
} from "../services/api";

const inFlightExpertScripts = new Map<string, Promise<ExpertScriptResponse>>();

function buildRequestKey(
  scenarioId: string,
  helperTimeline?: CallEventItem[]
): string {
  const len = helperTimeline?.length ?? 0;
  const firstType = len > 0 ? helperTimeline![0]?.type ?? "" : "";
  const last = len > 0 ? helperTimeline![len - 1] : undefined;
  const lastMs = last?.t_ms ?? 0;
  const lastType = last?.type ?? "";
  return `${scenarioId}::${len}::${firstType}::${lastType}::${lastMs}`;
}

/**
 * Deduplicates concurrent in-flight expert script requests (e.g. React StrictMode
 * double-mount or rapid re-triggers) so POST /api/debrief/expert-script fires once.
 */
export function loadExpertScriptDeduped(
  scenarioId: string,
  helperTimeline?: CallEventItem[]
): Promise<ExpertScriptResponse> {
  const key = buildRequestKey(scenarioId, helperTimeline);
  const existing = inFlightExpertScripts.get(key);
  if (existing) {
    return existing;
  }

  const promise = fetchExpertScript(scenarioId, helperTimeline).finally(() => {
    if (inFlightExpertScripts.get(key) === promise) {
      inFlightExpertScripts.delete(key);
    }
  });
  inFlightExpertScripts.set(key, promise);
  return promise;
}

export function clearInFlightExpertScripts(): void {
  inFlightExpertScripts.clear();
}
