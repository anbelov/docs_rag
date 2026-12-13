from uuid import UUID

from pydantic import BaseModel, Field


class SearchRequest(BaseModel):
    question: str = Field(min_length=1, max_length=2000)
    limit: int = Field(default=5, ge=1, le=50)
    document_id: UUID | None = None


class SearchResult(BaseModel):
    document_id: UUID
    chunk_index: int
    content: str
    distance: float


class SearchResponse(BaseModel):
    question: str
    results: list[SearchResult]
    total: int
