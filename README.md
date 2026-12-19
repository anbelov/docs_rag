# RAG проект для работы с корпоративными документами.

RAG-приложение для вопросов по загруженным договорам. Документы хранятся в MinIO, их текст разбивается на фрагменты, локальная модель Сбера строит эмбеддинги, а найденные фрагменты передаются GigaChat для подготовки ответа.

> Сейчас backend извлекает текст только из DOCX. PDF и TXT интерфейс пока позволяет выбрать, но backend их не обрабатывает.

## Требования

Для запуска всего приложения:

- Docker Desktop или Docker Engine с Docker Compose;
- доступ в интернет для загрузки Docker-образов, сборки MinIO, скачивания embedding-модели и вызовов Cloud.ru API;
- API-ключ Cloud.ru для GigaChat.

Для локальной разработки без контейнеров приложения дополнительно нужны Python 3.12+, [uv](https://docs.astral.sh/uv/), Node.js 22+ и npm. PostgreSQL с pgvector и MinIO всё равно должны быть запущены.


## Стек

- **Backend:** Python 3.12, FastAPI, SQLAlchemy Async, Alembic, langchain
- **Frontend:** React, TypeScript, Vite; production-раздача через Nginx.
- **База:** PostgreSQL 17 с расширением pgvector.
- **Файловое хранилище:** MinIO.
- **Эмбеддинги:** `ai-sage/Giga-Embeddings-instruct` через Hugging Face и `langchain-huggingface`. Модель загружается и выполняется локально на CPU; при первом использовании нужен доступ в интернет.
- **LLM:** `GigaChat/GigaChat-4-708B-A41` через Cloud.ru Foundation Models API. Генерация ответа не локальная; нужен API-ключ Cloud.ru.
- **Оркестрация:** Docker Compose. Backend автоматически создаёт расширение pgvector, выполняет миграции и проверяет наличие бакета MinIO при старте.


## Быстрый запуск через Docker Compose

1. Создайте локальный файл окружения:

	```sh
	cp back-end/.env.example back-end/.env
	```

2. Откройте `back-end/.env` и задайте `CLOUD_API_KEY`. Для локального Compose остальные значения уже согласованы с настройками сервисов.

3. Соберите и запустите приложение из корня проекта:

	```sh
	docker compose up --build
	```

Первый запуск может быть долгим: Docker собирает MinIO из исходников, а Hugging Face скачивает embedding-модель при первом запросе к обработке/поиску.

### Адреса сервисов

- Приложение: <http://localhost:8080>
- Backend API и Swagger: <http://localhost:8000/docs>
- Проверка backend: <http://localhost:8000/health>
- MinIO API: <http://localhost:9000>
- MinIO Console: <http://localhost:9001>
- PostgreSQL: `localhost:5434`

Порты и локальные тестовые учётные данные заданы в `docker-compose.yml`. Пароли Compose предназначены только для локальной разработки: перед развёртыванием в общей или публичной сети замените их, ограничьте доступ к PostgreSQL и MinIO и настройте TLS.

Остановить контейнеры можно командой `docker compose down`. Данные сохраняются в именованных томах `postgres_data` и `minio_data`. Команда `docker compose down -v` удалит эти данные.

## Локальная разработка

Сначала создайте `back-end/.env` по примеру выше, затем из корня проекта запустите PostgreSQL и MinIO:

```sh
docker compose up -d db minio
```

В отдельном терминале запустите backend:

```sh
cd back-end
uv sync --frozen
uv run uvicorn app.main:app --reload
```

В другом терминале запустите frontend:

```sh
cd front-end
npm install
npm run dev
```

Frontend будет доступен на <http://localhost:5173>; Vite проксирует `/api` на локальный backend. Для Docker Compose frontend доступен на порту 8080.

## Основные API-маршруты

- `POST /documents/upload` — загрузить DOCX;
- `GET /documents/` — список документов;
- `GET /documents/{document_id}/download` — скачать документ;
- `POST /documents/search` — найти релевантные фрагменты;
- `POST /chat/ask` — получить ответ по найденным фрагментам;
- `GET /health` и `GET /health/db` — проверки backend и базы.

## Переменные окружения

Шаблон находится в `back-end/.env.example`. Не записывайте реальные ключи и пароли в README или исходники и не добавляйте `back-end/.env` в систему контроля версий.

| Переменная | Назначение |
| --- | --- |
| `DATABASE_URL` | SQLAlchemy URL PostgreSQL. В примере указан адрес для запуска backend на хосте; Compose подменяет его адресом контейнера базы. |
| `MINIO_ENDPOINT` | Адрес MinIO. В примере указан адрес для хоста; Compose подменяет его адресом контейнера. |
| `MINIO_ACCESS_KEY` | Ключ доступа backend к MinIO; для локального Compose должен соответствовать `MINIO_ROOT_USER`. |
| `MINIO_SECRET_KEY` | Секрет backend для MinIO; для локального Compose должен соответствовать `MINIO_ROOT_PASSWORD`. |
| `MINIO_BUCKET` | Имя бакета для файлов. Backend создаёт бакет при старте, если его нет. |
| `MINIO_SECURE` | Использовать ли TLS при подключении к MinIO (`false` для локального Compose). |
| `CLOUD_API_KEY` | API-ключ Cloud.ru для вызова GigaChat; обязателен для генерации ответов. |

В Compose заданы тестовые реквизиты PostgreSQL и MinIO. Значения из `.env.example` — только для локального стенда, их нельзя считать production-секретами.

## Обработка данных и ограничения

1. Backend извлекает текст из DOCX и делит его на фрагменты размером до 1000 символов с перекрытием 150 символов.
2. Локальная embedding-модель вычисляет векторы; PostgreSQL/pgvector хранит фрагменты и выполняет семантический поиск.
3. Найденный контекст и вопрос отправляются в Cloud.ru API для генерации ответа GigaChat.
4. Оригинальные файлы хранятся в MinIO.

Учитывайте, что вопрос и найденные фрагменты документов передаются внешнему API Cloud.ru. Не загружайте конфиденциальные документы, если это не разрешено вашей политикой обработки данных.

## Проверки

- Backend health: `GET /health`;
- Database health: `GET /health/db`;
- Frontend production build: из каталога `front-end` выполнить `npm run build`.
