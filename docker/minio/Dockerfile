# MinIO из открытого репозитория: Docker сам клонирует нужный тег,
# поэтому локальный клон minio-src для сборки больше не нужен.
FROM golang:1.24 AS builder

ARG MINIO_REPO=https://github.com/minio/minio.git
ARG MINIO_REF=RELEASE.2025-10-15T17-29-55Z

RUN git clone --depth 1 --branch "$MINIO_REF" "$MINIO_REPO" /src
WORKDIR /src
RUN CGO_ENABLED=0 go build -trimpath -o /minio .

FROM debian:bookworm-slim
COPY --from=builder /etc/ssl/certs/ca-certificates.crt /etc/ssl/certs/ca-certificates.crt
COPY --from=builder /minio /usr/local/bin/minio
ENTRYPOINT ["minio"]
