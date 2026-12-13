from app.services.document_service import DocumentService
from app.services.llm_service import LLMService


class RAGService:
    def __init__(
        self,
        document_service: DocumentService,
        llm_service: LLMService,
    ):
        self.document_service = document_service
        self.llm_service = llm_service

    async def answer(
        self,
        question: str,
        limit: int = 5,
        document_id=None,
    ) -> str:
        search_results = await self.document_service.search_documents(
            question=question,
            limit=limit,
            document_id=document_id,
        )

        context = "\n\n".join(
            chunk.content
            for chunk, distance in search_results
        )

        prompt = f"""
            Ответь на вопрос пользователя, используя только предоставленный контекст.

            Если в контексте нет ответа, сообщи об этом.
            Не придумывай информацию.

            Контекст:
            {context}

            Вопрос:
            {question}

            Ответ:
            """

            return await self.llm_service.generate(prompt)
