from minio import Minio
from app.core.config import settings


class MinioStorage:
    def __init__(self):
        self.client = Minio(
            endpoint=settings.MINIO_ENDPOINT,
            access_key=settings.MINIO_ACCESS_KEY,
            secret_key=settings.MINIO_SECRET_KEY,
            secure=settings.MINIO_SECURE,
        )
        self.bucket = settings.MINIO_BUCKET

    def ensure_bucket_exists(self):
        if not self.client.bucket_exists(self.bucket):
            self.client.make_bucket(self.bucket)
            
    def get_object(self, storage_key: str):
        return self.client.get_object(
            bucket_name=self.bucket,
            object_name=storage_key,
        )


minio_storage = MinioStorage()
