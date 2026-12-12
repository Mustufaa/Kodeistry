export type ReviewSelection = { select_all: boolean; repository_ids: number[] };
export type ReviewMode = "all" | "single" | "selected";
export type ReviewDraft = { mode: ReviewMode; ids: number[] };

export function savedReviews(selection: ReviewSelection): ReviewDraft {
  return {
    mode: selection.select_all ? "all" : selection.repository_ids.length === 1 ? "single" : "selected",
    ids: selection.repository_ids,
  };
}

export function changeReviewMode(draft: ReviewDraft, mode: ReviewMode): ReviewDraft {
  if (mode === "all" || (mode === "single" && draft.ids.length > 1)) return { mode, ids: [] };
  return { mode, ids: draft.ids };
}

export function toggleReview(draft: ReviewDraft, id: number): ReviewDraft {
  if (draft.mode === "all") return draft;
  if (draft.mode === "single") return { mode: "single", ids: [id] };
  const ids = draft.ids.includes(id) ? draft.ids.filter((value) => value !== id) : [...draft.ids, id];
  return { mode: "selected", ids };
}
