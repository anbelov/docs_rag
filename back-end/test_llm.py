import asyncio

from app.services.llm_service import LLMService


async def main():
    llm = LLMService()

    response = await llm.generate(
        "Ответь кратко на русском: что такое RAG?"
    )

    print(response)


if __name__ == "__main__":
    asyncio.run(main())
