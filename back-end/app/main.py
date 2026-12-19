from contextlib import asynccontextmanager
import asyncio

from alembic import command
from alembic.config import Config
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.api.routers.documents import router as documents_router
from app.api.routers.chat import router as chat_router
from app.db.database import engine
from app.storage.minio import minio_storage


@asynccontextmanager
async def lifespan(_: FastAPI):
    async with engine.begin() as connection:
        await connection.execute(text("CREATE EXTENSION IF NOT EXISTS vector"))

    alembic_config = Config("alembic.ini")
    await asyncio.to_thread(command.upgrade, alembic_config, "head")

    for attempt in range(20):
        try:
            minio_storage.ensure_bucket_exists()
            break
        except Exception:
            if attempt == 19:
                raise
            await asyncio.sleep(1)

    yield


app = FastAPI(lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:8080",
        "http://127.0.0.1:8080",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(documents_router)
app.include_router(chat_router)


@app.get("/health/db")
async def check_database():
    async with engine.connect() as connection:
        result = await connection.execute(text("SELECT 1"))

    return {
        "database": "connected",
        "result": result.scalar()
    }


@app.get("/health")
async def health_check():
    return {"status": "ok"}
