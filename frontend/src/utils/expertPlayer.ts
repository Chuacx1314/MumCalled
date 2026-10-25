export type ExpertPlayerStatus = "playing" | "paused" | "asking" | "done";

export interface ExpertPlayerState<T = any> {
  steps: T[];
  index: number;
  status: ExpertPlayerStatus;
}

export type ExpertPlayerAction =
  | { type: "lineEnded" }
  | { type: "pause" }
  | { type: "resume" }
  | { type: "next" }
  | { type: "prev" }
  | { type: "askStart" }
  | { type: "askEnd" };

export function initialExpertPlayer<T = any>(steps: T[]): ExpertPlayerState<T> {
  const isEmpty = !steps || steps.length === 0;
  return {
    steps: steps ?? [],
    index: 0,
    status: isEmpty ? "done" : "playing",
  };
}

export function expertPlayerReducer<T = any>(
  state: ExpertPlayerState<T> = initialExpertPlayer([]),
  action: ExpertPlayerAction
): ExpertPlayerState<T> {
  switch (action.type) {
    case "lineEnded": {
      if (state.status !== "playing") {
        return state;
      }
      if (state.index >= state.steps.length - 1) {
        return { ...state, status: "done" };
      }
      return { ...state, index: state.index + 1 };
    }
    case "pause": {
      if (state.status === "done") {
        return state;
      }
      return { ...state, status: "paused" };
    }
    case "resume": {
      if (state.status === "done") {
        return state;
      }
      return { ...state, status: "playing" };
    }
    case "next": {
      if (state.steps.length === 0) {
        return state;
      }
      const maxIndex = state.steps.length - 1;
      const nextIndex = Math.min(maxIndex, state.index + 1);
      return { ...state, index: nextIndex };
    }
    case "prev": {
      if (state.steps.length === 0) {
        return state;
      }
      const prevIndex = Math.max(0, state.index - 1);
      return { ...state, index: prevIndex };
    }
    case "askStart": {
      return { ...state, status: "asking" };
    }
    case "askEnd": {
      return { ...state, status: "paused" };
    }
    default:
      return state;
  }
}
