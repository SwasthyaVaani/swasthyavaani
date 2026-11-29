# Dockerfile for the Swasthya Vaani AI engine service.
# Production-ready slim Python 3.11 container for Docker Compose integration.
# This image is consumed by the root ``docker-compose.yml`` under the service
# name ``ai-engine`` and exposed on port 8001 (mapped to the backend network).
#
# The entrypoint starts the FastAPI wrapper that implements the contract
# agreed with ``swasthyavaani-backend`` and ``swasthyavaani-frontend``.
#
# Colleagues: do NOT change the ``EXPOSE`` or ``CMD`` without also updating
# the root ``docker-compose.yml`` service definition.

FROM python:3.11-slim

# --- Environment ---
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    # Make sure pip installs into the virtualenv when one exists,
    # but we run the app as a non-root user without a venv; packages go
    # directly into the system paths which is fine for a slim container.
    PIP_NO_CACHE_DIR=1

WORKDIR /srv/ai_engine

# --- Install system-level requirements ---
# The AI engine only needs libffi for google-genai and libc6 edge-tts.
# We keep this minimal; add more only if a concrete dependency arises.
RUN apt-get update && \
    apt-get install -y --no-install-recommends \
        libffi12 \
        libgcc1 \
        libstdc++6 \
        && rm -rf /var/lib/apt/lists/*

# --- Copy requirements first (Docker cache friendliness) ---
COPY requirements.txt .
# Install Python deps. --no-deps is fine because we only have tiny deps;
# the real deps (google-genai, edge-tts) are imported lazily.
RUN pip install --no-cache-dir \
    -r requirements.txt \
    && if [ -n "$PIP_CONFIRM_YES" ]; then echo y | pip install -r requirements.txt; fi

# --- Copy application code ---
COPY ai_engine ./ai_engine
COPY main.py ./

# --- Non-root user (uid 10001 matches the backend convention) ---
RUN useradd --no-create-home --uid 10001 appuser
USER appuser

# --- Expose the API port ---
# The root docker-compose.yml maps this to loopback port 8001.
EXPOSE 8001

# --- Start the service ---
# The FastAPI app creates its own uvicorn configuration internally.
CMD ["python", "-m", "uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8001", "--no-access-log"]
