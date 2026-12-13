from langchain_mistralai import ChatMistralAI

from app.core.config import settings


class LLMService:
    def __init__(self):
        self.model = ChatMistralAI(
            model="mistral-small-latest",
            api_key=settings.MISTRAL_API_KEY,
            temperature=0.1,
            max_tokens=1024,
        )

    async def generate(self, prompt: str) -> str:
        response = await self.model.ainvoke(prompt)
        return response.content
