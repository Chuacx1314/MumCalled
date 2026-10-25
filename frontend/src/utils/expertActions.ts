import type { ExpertStep, ExpertToolType } from "../services/api";

export type ExpertActionKind = "click" | "type" | "zoom";

export interface ExpertClickAction {
  kind: "click";
  spot: string;
}

export interface ExpertTypeAction {
  kind: "type";
  spot: string;
  text: string;
}

export interface ExpertZoomAction {
  kind: "zoom";
  spot: string;
}

export type ExpertAction =
  | ExpertClickAction
  | ExpertTypeAction
  | ExpertZoomAction;

interface ToolRecipe {
  input: string;
  submit: string;
  defaultSpot: string;
}

const TOOL_RECIPES: Record<ExpertToolType, ToolRecipe> = {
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
  if (!step || !step.tool || !Object.hasOwn(TOOL_RECIPES, step.tool)) {
    return [];
  }

  const recipe = TOOL_RECIPES[step.tool as ExpertToolType];
  if (!recipe) {
    return [];
  }

  const trimmedSpot = typeof step.spot === "string" ? step.spot.trim() : undefined;
  const zoomSpot = trimmedSpot && trimmedSpot.length > 0 ? trimmedSpot : recipe.defaultSpot;

  const rawQuery =
    typeof step.query === "string"
      ? step.query
      : typeof step.query === "number" && Number.isFinite(step.query)
      ? String(step.query)
      : undefined;
  const trimmedQuery = rawQuery?.trim();
  if (!trimmedQuery) {
    return zoomSpot ? [{ kind: "zoom", spot: zoomSpot }] : [];
  }

  const actions: ExpertAction[] = [
    { kind: "click", spot: recipe.input },
    { kind: "type", spot: recipe.input, text: trimmedQuery },
    { kind: "click", spot: recipe.submit },
  ];

  if (zoomSpot) {
    actions.push({ kind: "zoom", spot: zoomSpot });
  }

  return actions;
}
