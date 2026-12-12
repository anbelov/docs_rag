from langchain_huggingface import HuggingFaceEmbeddings


class EmbeddingService:
    def __init__(self):
        self.model = HuggingFaceEmbeddings(
            model_name="ai-sage/Giga-Embeddings-instruct",
            model_kwargs={
                "device": "mps",
                "trust_remote_code": True,
            },
            encode_kwargs={
                "normalize_embeddings": True,
            },
            query_encode_kwargs={
                "normalize_embeddings": True,
                "prompt": (
                    "Instruct: Given a question, retrieve passages "
                    "that answer the question\nQuery: "
                ),
            },
        )

    def embed_documents(self, texts: list[str]) -> list[list[float]]:
        return self.model.embed_documents(texts)

    def embed_query(self, text: str) -> list[float]:
        return self.model.embed_query(text)
