from langchain_openai import ChatOpenAI

from app.core.config import settings


class CloudService:
    def __init__(self):
        self.model = ChatOpenAI(
            model="GigaChat/GigaChat-4-708B-A41",
            api_key=settings.CLOUD_API_KEY,
            base_url="https://foundation-models.api.cloud.ru/v1",
            temperature=0.5,
            max_tokens=2500,
            extra_body={
                "provider": {
                    "sort": "price"
                }
            },
        )

    async def generate(self, prompt: str) -> str:
        response = await self.model.ainvoke(prompt)
        return str(response.content)


class LLMService:
    def __init__(self):
        self.model = CloudService()

    async def generate(self, prompt: str) -> str:
        return await self.model.generate(prompt)
