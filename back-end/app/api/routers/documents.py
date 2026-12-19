from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy.ext.asyncio import AsyncSession
from urllib.parse import quote
from app.db.dependencies import get_db
from app.services.document_service import DocumentService

from app.api.schemas.search import SearchRequest, SearchResponse, SearchResult

from uuid import UUID

from fastapi.responses import StreamingResponse


router = APIRouter(prefix="/documents", tags=["Documents"])


@router.post("/upload")
async def upload_document(
    file: UploadFile = File(...),
    session: AsyncSession = Depends(get_db),
):
    service = DocumentService(session)

    try:
        document = await service.upload_document(
            filename=file.filename,
            content_type=file.content_type,
            file_data=await file.read(),
        )
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail="Document upload failed",
        ) from exc

    return {
        "id": str(document.id),
        "filename": document.filename,
        "content_type": document.content_type,
        "file_size": document.file_size,
    }


@router.get("/")
async def get_documents(
    session: AsyncSession = Depends(get_db),
):
    service = DocumentService(session)
    documents = await service.get_all_documents()

    return [
        {
            "id": str(document.id),
            "filename": document.filename,
            "content_type": document.content_type,
            "file_size": document.file_size,
            "created_at": document.created_at,
        }
        for document in documents
    ]



@router.get("/{document_id}/download")
async def download_document(
    document_id: UUID,
    session: AsyncSession = Depends(get_db),
):
    service = DocumentService(session)

    result = await service.download_document(document_id)

    if not result:
        raise HTTPException(
            status_code=404,
            detail="Document not found",
        )

    document, response = result

    return StreamingResponse(
        response,
        media_type=document.content_type,
        headers={
            "Content-Disposition": f'attachment; filename="{quote(document.filename)}"'
        },
    )


@router.post("/search", response_model=SearchResponse)
async def search_documents(
    request: SearchRequest,
    session: AsyncSession = Depends(get_db),
):
    service = DocumentService(session)

    results = await service.search_documents(
        question=request.question,
        limit=request.limit,
        document_id=request.document_id,
    )

    return SearchResponse(
        question=request.question,
        results=[
            SearchResult(
                document_id=chunk.document_id,
                chunk_index=chunk.chunk_index,
                content=chunk.content,
                distance=distance,
            )
            for chunk, distance in results
        ],
        total=len(results),
    )
