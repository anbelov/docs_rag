from langchain_gigachat import GigaChat

from app.core.config import settings

class GigaChatService:
    def __init__(self):
        self.model = GigaChat(
            credentials=settings.GIGACHAT_CREDENTIALS,
            ca_bundle_file=str(settings.gigachat_ca_bundle_file),
            verify_ssl_certs=False,
            temperature=0.1,
            max_tokens=1024
            )

    async def generate(self, prompt: str) -> str:
        response = await self.model.ainvoke(prompt)
        return response.content


class LLMService:
    def __init__(self, gigachat: GigaChatService | None = None):
        self.model = gigachat or GigaChatService()

    def generate(self, prompt: str) -> str:
        return self.model.generate(prompt)

test = LLMService(GigaChatService())
