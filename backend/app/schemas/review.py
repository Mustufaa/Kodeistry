from datetime import datetime
from enum import Enum
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, PrivateAttr, PositiveInt, model_validator


class ManualReviewRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    mode: Literal["single", "selected", "all"]
    repository_ids: list[PositiveInt] = Field(default_factory=list)

    @model_validator(mode="after")
    def validate_scope(self):
        count = len(self.repository_ids)
        if len(set(self.repository_ids)) != count:
            raise ValueError("Choose each repository once.")
        if (self.mode == "all" and count) or (self.mode == "single" and count != 1) or (self.mode == "selected" and not count):
            raise ValueError("Choose repositories that match the selected scope.")
        return self


class Severity(str, Enum):
    """
    Severity of a code review finding.
    """

    CRITICAL = "critical"
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"
    INFO = "info"


class ReviewCategory(str, Enum):
    """
    Category of a code review finding.
    """

    SECURITY = "security"
    BUG = "bug"
    PERFORMANCE = "performance"
    QUALITY = "quality"
    STYLE = "style"
    TESTING = "testing"


class ReviewFinding(BaseModel):
    """
    A single code review finding.
    """

    filename: str

    line: int = Field(
        ge=1,
    )

    severity: Severity

    category: ReviewCategory

    message: str = Field(
        min_length=1,
    )

    suggestion: str | None = None

    why_it_matters: str | None = None

    recommended_approach: str | None = None

    verification_steps: str | None = None


class PersistedReviewFinding(ReviewFinding):
    id: int
    review_id: int
    repository_id: int
    repository_name: str
    pull_request_number: int
    commit_sha: str
    status: str
    verification_status: str = "OPEN"
    triage_status: str = "ACTIVE"
    tracked_finding_id: int | None = None
    checked_commit_sha: str | None = None
    checked_at: datetime | None = None
    verification_reason: str | None = None
    created_at: datetime
    resolved_at: datetime | None = None
    github_url: str | None = None


class ReviewResult(BaseModel):
    """
    Provider output. Database identities are assigned only after review.
    """

    # Provider metadata stays out of prompts, structured output schemas and PR responses.
    _ai_model: str | None = PrivateAttr(default=None)
    _ai_tokens: int | None = PrivateAttr(default=None)
    _ai_cost_usd: float | None = PrivateAttr(default=None)

    findings: list[ReviewFinding] = Field(
        default_factory=list,
    )

    files_reviewed: int = Field(
        ge=0,
    )

    lines_reviewed: int = Field(
        ge=0,
    )


class ReviewRunResponse(BaseModel):
    """
    Summary of a completed or processed review run.
    """

    id: int

    repository_id: int

    pull_request_number: int

    commit_sha: str

    status: str

    findings_count: int

    created_at: datetime

    completed_at: datetime | None = None

    model_config = ConfigDict(from_attributes=True)


class ReviewRunDetailResponse(ReviewRunResponse):
    """
    Detailed review run including persisted finding identities and tracking state.
    """

    findings: list[PersistedReviewFinding] = Field(
        default_factory=list,
    )
