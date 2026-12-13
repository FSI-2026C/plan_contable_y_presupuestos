FROM ghcr.io/astral-sh/uv:0.13.1 AS uv
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    UV_CACHE_DIR=/tmp/uv-cache
WORKDIR /app
COPY --from=uv /uv /usr/local/bin/uv
COPY backend/ .
COPY documentacion/datos/catalogo_inicial_pcge.csv ./datos/catalogo_inicial_pcge.csv
RUN if [ -f uv.lock ]; then uv sync --locked --no-dev --no-install-project; \
    else uv sync --no-dev --no-install-project; fi
RUN DJANGO_SECRET_KEY=build-only-collectstatic-key .venv/bin/python manage.py collectstatic --noinput \
    && useradd --uid 10001 --create-home appuser
USER appuser
EXPOSE 8000
CMD [".venv/bin/gunicorn", "config.wsgi:application", "--bind", "0.0.0.0:8000", "--workers", "2", "--access-logfile", "-", "--error-logfile", "-"]
