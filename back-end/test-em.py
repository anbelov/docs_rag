import torch
from langchain_huggingface import HuggingFaceEmbeddings

print(f"MPS available: {torch.backends.mps.is_available()}")

embeddings = HuggingFaceEmbeddings(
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

print("Model loaded!")

document = "Договор поставки оборудования сроком на один год."
query = "Какой срок действия договора?"

document_embedding = embeddings.embed_documents([document])
query_embedding = embeddings.embed_query(query)

print("Document embedding dimension:", len(document_embedding[0]))
print("Query embedding dimension:", len(query_embedding))
print("First 5 values:", document_embedding[0][:5])
