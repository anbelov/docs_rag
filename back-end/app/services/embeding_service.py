from functools import cached_property

from langchain_huggingface import HuggingFaceEmbeddings


class EmbeddingService:
    @cached_property
    def model(self) -> HuggingFaceEmbeddings:
        return HuggingFaceEmbeddings(
            model_name="ai-sage/Giga-Embeddings-instruct",
            model_kwargs={
                "device": "cpu",
                "trust_remote_code": True,
            },
            encode_kwargs={
                "normalize_embeddings": True,
            },
            query_encode_kwargs={
                "normalize_embeddings": True,
                "prompt": (
                    "Инструкция: Дан вопрос, найди ответ в тексте "
                    "которые отвечают на \nвопрос: "
                ),
            },
        )

    def embed_documents(self, texts: list[str]) -> list[list[float]]:
        return self.model.embed_documents(texts)

    def embed_query(self, text: str) -> list[float]:
        return self.model.embed_query(text)
