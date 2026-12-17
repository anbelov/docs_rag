import { ChangeEvent, FormEvent, useEffect, useState } from "react";
import { ApiClient, DocumentItem, SearchResponse } from "./api";

const api = new ApiClient();

export default function App() {
    const [page, setPage] = useState<"documents" | "chat">("documents");
    const [documents, setDocuments] = useState<DocumentItem[]>([]);
    const [question, setQuestion] = useState("");
    const [search, setSearch] = useState<SearchResponse | null>(null);
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const [backendHealthy, setBackendHealthy] = useState(false);

    const refreshDocuments = async () => {
        try {
            setDocuments(await api.getDocuments());
        } catch (caught) {
            setError(caught instanceof Error ? caught.message : "Не удалось загрузить документы");
        }
    };

    useEffect(() => {
        void api.health().then(setBackendHealthy);
        void refreshDocuments();
    }, []);

    const upload = async (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;

        setBusy(true);
        setError("");
        try {
            await api.uploadDocument(file);
            await refreshDocuments();
        } catch (caught) {
            setError(caught instanceof Error ? caught.message : "Не удалось загрузить файл");
        } finally {
            setBusy(false);
            event.target.value = "";
        }
    };

    const searchChunks = async (event: FormEvent) => {
        event.preventDefault();
        const query = question.trim();
        if (!query) return;

        setBusy(true);
        setError("");
        try {
            setSearch(await api.search(query, 5, null));
        } catch (caught) {
            setError(caught instanceof Error ? caught.message : "Поиск не выполнен");
        } finally {
            setBusy(false);
        }
    };

    const download = async (document: DocumentItem) => {
        try {
            await api.downloadDocument(document);
        } catch (caught) {
            setError(caught instanceof Error ? caught.message : "Не удалось скачать файл");
        }
    };

    return (
        <main className="app-shell">
            <aside className="sidebar">
                <div className="brand">RAG<span>Contracts</span></div>

                <nav className="nav">
                    <button className={page === "documents" ? "nav-button active" : "nav-button"} onClick={() => setPage("documents")}>
                        Документы
                    </button>
                    <button className={page === "chat" ? "nav-button active" : "nav-button"} onClick={() => setPage("chat")}>
                        Поиск по документам
                    </button>
                </nav>

                {page === "documents" && (
                    <>
                        <label className="upload-button">
                            <input type="file" accept=".pdf,.docx,.txt" onChange={upload} />
                            Загрузить документ
                        </label>

                        <div className="document-heading">Документы</div>
                        <div className="document-list">
                            {documents.map((document) => (
                                <article className="document-card" key={document.id}>
                                    <span className="document-name">{document.filename}</span>
                                    <button
                                        className="download"
                                        onClick={() => void download(document)}
                                    >
                                        Скачать
                                    </button>
                                </article>
                            ))}
                        </div>
                    </>
                )}

                <div className={backendHealthy ? "status online" : "status"}>
                    Backend {backendHealthy ? "online" : "offline"}
                </div>
            </aside>

            <section className="workspace">
                <header className="topbar">
                    <div>
                        <h1>{page === "documents" ? "Библиотека документов" : "Поиск по документам"}</h1>
                        <p>{page === "documents" ? "Загрузка и скачивание файлов" : "Найдите релевантные фрагменты во всех документах"}</p>
                    </div>
                </header>

                {error && <div className="error">{error}</div>}

                {page === "documents" ? (
                    <section className="library-grid">
                        {documents.map((document) => (
                            <article className="library-card" key={document.id}>
                                <h2>{document.filename}</h2>
                                <p>{document.content_type}</p>
                                <button onClick={() => void download(document)}>Скачать</button>
                            </article>
                        ))}
                        {documents.length === 0 && <div className="empty">Документы ещё не загружены.</div>}
                    </section>
                ) : (
                    <div className="content-grid">
                        <section className="chat-panel">
                            <div className="messages">
                                <div className="empty">
                                    {busy ? "Ищу фрагменты…" : "Введите вопрос, чтобы найти фрагменты в документах."}
                                </div>
                            </div>

                            <form className="chat-form" onSubmit={searchChunks}>
                                <input
                                    value={question}
                                    onChange={(event) => setQuestion(event.target.value)}
                                    placeholder="Что найти в документах?"
                                />
                                <button type="submit" disabled={busy}>Отправить</button>
                            </form>
                        </section>

                        <section className="results-panel">
                            <div className="results-heading">Результаты поиска</div>
                            {!search && <div className="empty">Здесь появятся найденные фрагменты.</div>}
                            {search?.results.map((result) => (
                                <article className="result-card" key={`${result.document_id}-${result.chunk_index}`}>
                                    <div className="result-meta">Фрагмент {result.chunk_index + 1} · дистанция {result.distance.toFixed(4)}</div>
                                    <p>{result.content}</p>
                                </article>
                            ))}
                        </section>
                    </div>
                )}
            </section>
        </main>
    );
}
