import type { ExpertStep } from "../services/api";

export type ExpertActionKind = "click" | "type" | "zoom";

export interface ExpertAction {
  kind: ExpertActionKind;
  spot: string;
  text?: string;
}

interface ToolRecipe {
  input: string;
  submit: string;
  defaultSpot: string;
}

const TOOL_RECIPES: Record<string, ToolRecipe> = {
  semak_mule: {
    input: "semak-input",
    submit: "semak-submit",
    defaultSpot: "semak-reports",
  },
  domain_lookup: {
    input: "whois-input",
    submit: "whois-submit",
    defaultSpot: "whois-age",
  },
  file_scan: {
    input: "scan-input",
    submit: "scan-submit",
    defaultSpot: "scan-detections",
  },
};

/**
 * Pure function: actionsForStep(step) -> ExpertAction[]
 * Derives concrete interaction actions for an expert step.
 * - Recipe per tool: [click input, type input query, click submit, zoom spot ?? default]
 * - No query -> only zoom (if spot or default)
 * - No tool -> []
 */
export function actionsForStep(step?: ExpertStep | null): ExpertAction[] {
  if (!step || !step.tool) {
    return [];
  }

  const recipe = TOOL_RECIPES[step.tool];
  const zoomSpot = step.spot && step.spot.length > 0 ? step.spot : recipe?.defaultSpot;

  if (!step.query) {
    return zoomSpot ? [{ kind: "zoom", spot: zoomSpot }] : [];
  }

  if (!recipe) {
    return zoomSpot ? [{ kind: "zoom", spot: zoomSpot }] : [];
  }

  const actions: ExpertAction[] = [
    { kind: "click", spot: recipe.input },
    { kind: "type", spot: recipe.input, text: step.query },
    { kind: "click", spot: recipe.submit },
  ];

  if (zoomSpot) {
    actions.push({ kind: "zoom", spot: zoomSpot });
  }

  return actions;
}
