from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.dependencies import get_db
from app.services.document_service import DocumentService
from app.services.llm_service import LLMService
from app.services.rag_service import RAGService
from app.api.schemas.chat import ChatRequest, ChatResponse


router = APIRouter(prefix="/chat", tags=["Chat"])


@router.post("/ask", response_model=ChatResponse)
async def ask_question(
    request: ChatRequest,
    session: AsyncSession = Depends(get_db),
):
    document_service = DocumentService(session)
    llm_service = LLMService()

    rag_service = RAGService(
        document_service=document_service,
        llm_service=llm_service,
    )

    answer = await rag_service.answer(
        question=request.question,
        limit=request.limit,
        document_id=request.document_id,
    )

    return ChatResponse(
        question=request.question,
        answer=answer,
    )
