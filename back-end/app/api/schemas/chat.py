from pydantic import BaseModel, Field
from uuid import UUID


class ChatRequest(BaseModel):
    question: str = Field(min_length=1, max_length=2000)
    limit: int = Field(default=5, ge=1, le=50)
    document_id: UUID | None = None


class ChatResponse(BaseModel):
    question: str
    answer: str
