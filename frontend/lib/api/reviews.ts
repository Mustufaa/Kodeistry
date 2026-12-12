import { apiRequest } from "./client";
import type { ReviewRun } from "@/types/review";
import type { ReviewDraft } from "@/lib/review-selection";

export function runReviews(tenantId: number, draft: ReviewDraft) {
  return apiRequest<ReviewRun[]>(`/tenants/${tenantId}/reviews/run`, {
    method: "POST",
    body: JSON.stringify({ mode: draft.mode, repository_ids: draft.ids }),
  });
}

export async function getReviews(tenantId: number) {
  return apiRequest<ReviewRun[]>(`/tenants/${tenantId}/reviews`);
}

export async function getReview(tenantId: number, reviewId: number) {
  return apiRequest<ReviewRun>(`/tenants/${tenantId}/reviews/${reviewId}`);
}
