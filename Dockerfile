# ==========================================
# Stage 1: Build React Frontend
# ==========================================
FROM node:20-alpine AS frontend-builder
WORKDIR /build

COPY frontend/package*.json ./
RUN npm ci

COPY frontend/ ./
RUN npm run build

# ==========================================
# Stage 2: Production Python Backend + Runtime
# ==========================================
FROM python:3.12-slim-bookworm

# Install ffmpeg and system utilities
RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    ca-certificates \
    curl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install Python dependencies
COPY backend/requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir -U pip setuptools wheel && \
    pip install --no-cache-dir -r requirements.txt

# Copy Backend application code
COPY backend/app /app/app

# Copy Built Frontend static assets to /app/static
COPY --from=frontend-builder /build/dist /app/static

# Persistent Volumes
ENV DATA_DIR=/app/data
ENV DOWNLOADS_DIR=/app/downloads
ENV PYTHONUNBUFFERED=1

RUN mkdir -p /app/data /app/downloads

# Volume mount points for container restart/recreation persistence
VOLUME ["/app/data", "/app/downloads"]

EXPOSE 8080

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8080"]
