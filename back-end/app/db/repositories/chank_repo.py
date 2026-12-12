from dataclasses import dataclass

from sqlalchemy.ext.asyncio import AsyncSession
from app.db.models import DocumentChunk


@dataclass
class DocumentChunkRepository:
    session: AsyncSession

    async def create_many(self, chunks: list[DocumentChunk]) -> None:
        self.session.add_all(chunks)
        await self.session.flush()
