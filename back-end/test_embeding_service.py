from app.services.embeding_service import EmbeddingService

service = EmbeddingService()

document = "Договор поставки оборудования сроком на один год."
query = "Какой срок действия договора?"

document_embedding = service.embed_documents([document])
query_embedding = service.embed_query(query)

print("Document dimension:", len(document_embedding[0]))
print("Query dimension:", len(query_embedding))
