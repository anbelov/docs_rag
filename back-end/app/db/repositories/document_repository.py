from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.db.models import Document


class DocumentRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def create(self, document: Document) -> Document:
        self.session.add(document)
        await self.session.flush()
        return document

    async def get_by_id(self, document_id):
        return await self.session.get(Document, document_id)

    async def get_all(self):

        result = await self.session.execute(
            select(Document).order_by(Document.created_at.desc())
        )
        return result.scalars().all()

    async def delete(self, document: Document):
        await self.session.delete(document)
        await self.session.flush()

    async def get_all(self):
        result = await self.session.execute(
            select(Document).order_by(Document.created_at.desc())
        )
        return result.scalars().all()
