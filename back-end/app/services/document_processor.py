from io import BytesIO

from docx import Document as DocxDocument
from docx.text.paragraph import Paragraph
from docx.table import Table

from app.core.config import AppConfig


class DocumentProcessor:
    config = AppConfig()

    @classmethod
    def extract_text(cls, file_data: bytes) -> str:
        document = DocxDocument(BytesIO(file_data))
        blocks = []

        for block in document.iter_inner_content():
            if isinstance(block, Paragraph):
                text = block.text.strip()
                if text:
                    blocks.append(text)

            elif isinstance(block, Table):
                for row in block.rows:
                    cells = [
                        cell.text.strip()
                        for cell in row.cells
                        if cell.text.strip()
                    ]
                    if cells:
                        blocks.append(" | ".join(cells))

        text = "\n\n".join(blocks)

        if not text.strip():
            raise ValueError("Document contains no text")

        return text

    @classmethod
    def split_into_chunks(
        cls,
        text: str,
        chunk_size: int = config.chunk_size,
        overlap: int = config.overlap,
    ) -> list[str]:
        paragraphs = [
            paragraph.strip()
            for paragraph in text.split("\n")
            if paragraph.strip()
        ]

        chunks = []
        current_chunk = ""

        for paragraph in paragraphs:
            if len(paragraph) > chunk_size:
                if current_chunk:
                    chunks.append(current_chunk)
                    current_chunk = ""

                start = 0
                while start < len(paragraph):
                    end = start + chunk_size
                    chunks.append(paragraph[start:end])
                    start += chunk_size - overlap

                continue

            candidate = (
                f"{current_chunk}\n{paragraph}"
                if current_chunk
                else paragraph
            )

            if len(candidate) > chunk_size:
                chunks.append(current_chunk)
                current_chunk = paragraph
            else:
                current_chunk = candidate

        if current_chunk:
            chunks.append(current_chunk)

        return chunks
