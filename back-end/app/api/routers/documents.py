from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.dependencies import get_db
from app.services.document_service import DocumentService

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
