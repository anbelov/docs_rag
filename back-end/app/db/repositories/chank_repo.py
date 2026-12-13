from dataclasses import dataclass

from uuid import UUID
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.db.models import DocumentChunk


@dataclass
class DocumentChunkRepository:
    session: AsyncSession

    async def create_many(self, chunks: list[DocumentChunk]) -> None:
        self.session.add_all(chunks)
        await self.session.flush()

    async def search_similar(
        self,
        embedding: list[float],
        limit: int = 5,
        document_id: UUID | None = None
    ) -> list[tuple[DocumentChunk, float]]:

        distance = DocumentChunk.embedding.cosine_distance(embedding)

        stmt = (
            select(DocumentChunk, distance.label("distance"))
            .where(DocumentChunk.embedding.is_not(None))
            .order_by(distance)
            .limit(limit)
        )

        if document_id is not None:
            stmt = stmt.where(DocumentChunk.document_id == document_id)

        result = await self.session.execute(stmt)

        return [
            (chunk, float(distance))
            for chunk, distance in result.all()
        ]
