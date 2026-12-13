from langchain_gigachat import GigaChat
from app.core.config import settings

from langchain_openai import ChatOpenAI


class CloudService:
    def __init__(self):
        self.model = ChatOpenAI(
            model="GigaChat/GigaChat-4-708B-A41",
            api_key=settings.CLOUD_API_KEY,
            base_url="https://foundation-models.api.cloud.ru/v1",
            temperature=0.5,
            max_tokens=2500,
        )

    async def generate(self, prompt: str) -> str:
        response = await self.model.ainvoke(prompt)
        return response.content

# class GigaChatService:
#     def __init__(self):
#         self.model = GigaChat(
#             credentials=settings.GIGACHAT_CREDENTIALS,
#             ca_bundle_file=str(settings.gigachat_ca_bundle_file),
#             verify_ssl_certs=False,
#             temperature=0.1,
#             max_tokens=1024
#             )

#     async def generate(self, prompt: str) -> str:
#         response = await self.model.ainvoke(prompt)
#         return response.content


class LLMService:
    def __init__(self):
        self.model = CloudService()

    def generate(self, prompt: str) -> str:
        return self.model.generate(prompt)
