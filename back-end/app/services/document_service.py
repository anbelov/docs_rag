
import uuid
from io import BytesIO

import asyncio
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.repositories.document_repository import DocumentRepository
from app.storage.minio import minio_storage
from app.services.document_processor import DocumentProcessor
from app.db.models import Document, DocumentChunk
from app.db.repositories.chank_repo import DocumentChunkRepository

from .embeding_service import EmbeddingService

class DocumentService:
    storage = minio_storage
    processor = DocumentProcessor
    embedding_service = EmbeddingService()

    def __init__(self, session: AsyncSession):
        self.repository = DocumentRepository(session)
        self.chunk_repository = DocumentChunkRepository(session)
        self.session = session

    async def upload_document(
        self,
        filename: str,
        content_type: str,
        file_data: bytes,
    ) -> Document:

        text = self.processor.extract_text(file_data)
        chunks = self.processor.split_into_chunks(text)
        embeddings = await asyncio.to_thread(
            self.embedding_service.embed_documents,
            chunks,
        )

        document_id = uuid.uuid4()
        storage_key = f"{document_id}/{filename}"

        self.storage.client.put_object(
            bucket_name=self.storage.bucket,
            object_name=storage_key,
            data=BytesIO(file_data),
            length=len(file_data),
            content_type=content_type,
        )

        document = Document(
            id=document_id,
            filename=filename,
            storage_key=storage_key,
            content_type=content_type,
            file_size=len(file_data),
        )

        document_chunks = [
            DocumentChunk(
                document_id=document_id,
                chunk_index=index,
                content=chunk,
                embedding=embedding,
            )
            for index, (chunk, embedding) in enumerate(
                zip(chunks, embeddings, strict=True)
            )
        ]

        try:
            await self.repository.create(document)
            await self.chunk_repository.create_many(document_chunks)
            await self.session.commit()
            return document
        except Exception:
            await self.session.rollback()
            self.storage.client.remove_object(
                self.storage.bucket,
                storage_key,
            )
            raise

    async def get_all_documents(self):
        return await self.repository.get_all()

    async def download_document(self, document_id):
        document = await self.repository.get_by_id(document_id)

        if not document:
            return None
        response = self.storage.get_object(document.storage_key)

        return document, response

    async def search_documents(
        self,
        question: str,
        limit: int = 5,
        document_id: uuid.UUID | None = None,
    ):
        query_embedding = await asyncio.to_thread(
            self.embedding_service.embed_query,
            question,
        )

        result = await self.chunk_repository.search_similar(
            embedding=query_embedding,
            limit=limit,
            document_id=document_id,
        )
        return result
