from pathlib import Path

from pydantic import BaseModel
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    DATABASE_URL: str
    MINIO_ENDPOINT: str
    MINIO_ACCESS_KEY: str
    MINIO_SECRET_KEY: str
    MINIO_BUCKET: str
    MINIO_SECURE: bool = False

    GIGACHAT_CREDENTIALS: str
    GIGACHAT_CA_BUNDLE_FILE: str = "certs.pem"

    model_config = SettingsConfigDict(
        env_file=".env",
        extra="ignore"
    )

    @property
    def gigachat_ca_bundle_file(self) -> Path:
        return BASE_DIR / self.GIGACHAT_CA_BUNDLE_FILE


class AppConfig(BaseModel):
    chunk_size: int = 1000
    overlap: int = 150


appConfig = AppConfig()
settings = Settings()
