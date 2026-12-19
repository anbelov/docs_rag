export interface DocumentItem {
    id: string;
    filename: string;
    content_type: string;
    file_size: number;
    created_at: string;
}

export interface SearchResult {
    document_id: string;
    chunk_index: number;
    content: string;
    distance: number;
}

export interface SearchResponse {
    question: string;
    results: SearchResult[];
    total: number;
}

export interface ChatResponse {
    question: string;
    answer: string;
}

export class ApiClient {
    private readonly baseUrl = "/api";

    async health(): Promise<boolean> {
        const response = await fetch(`${this.baseUrl}/health`);
        return response.ok;
    }

    async getDocuments(): Promise<DocumentItem[]> {
        const response = await fetch(`${this.baseUrl}/documents/`);
        if (!response.ok) throw new Error("Не удалось загрузить документы");
        return response.json();
    }

    async uploadDocument(file: File): Promise<DocumentItem> {
        const formData = new FormData();
        formData.append("file", file);

        const response = await fetch(`${this.baseUrl}/documents/upload`, {
            method: "POST",
            body: formData,
        });
        if (!response.ok) throw new Error("Не удалось загрузить файл");
        return response.json();
    }

    async downloadDocument(document: DocumentItem): Promise<void> {
        const response = await fetch(`${this.baseUrl}/documents/${document.id}/download`);
        if (!response.ok) throw new Error("Не удалось скачать файл");

        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const link = documentProxy.createLink(url, document.filename);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
    }

    async search(question: string, limit: number, documentId: string | null): Promise<SearchResponse> {
        const response = await fetch(`${this.baseUrl}/documents/search`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ question, limit, document_id: documentId }),
        });
        if (!response.ok) throw new Error("Поиск не выполнен");
        return response.json();
    }

    async ask(question: string, limit: number): Promise<ChatResponse> {
        const response = await fetch(`${this.baseUrl}/chat/ask`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ question, limit }),
        });
        if (!response.ok) throw new Error("Не удалось получить ответ");
        return response.json();
    }
}

class DocumentProxy {
    createLink(url: string, filename: string): HTMLAnchorElement {
        const link = window.document.createElement("a");
        link.href = url;
        link.download = filename;
        window.document.body.appendChild(link);
        return link;
    }
}

const documentProxy = new DocumentProxy();
