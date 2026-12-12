from fastapi import FastAPI
from sqlalchemy import text
from app.api.routers.documents import router as documents_router
from app.db.database import engine

app = FastAPI()
app.include_router(documents_router)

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
