from pydantic import BaseModel
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    DATABASE_URL: str
    MINIO_ENDPOINT: str
    MINIO_ACCESS_KEY: str
    MINIO_SECRET_KEY: str
    MINIO_BUCKET: str
    MINIO_SECURE: bool = False
    MISTRAL_API_KEY: str

    GIGACHAT_CREDENTIALS: str
    GIGACHAT_CA_BUNDLE_FILE: str

    model_config = SettingsConfigDict(
        env_file=".env",
        extra="ignore"
    )

class AppConfig(BaseModel):
    chunk_size: int = 1000
    overlap: int = 150

appConfig = AppConfig()
settings = Settings()
