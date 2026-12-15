FROM python:3.13-alpine AS base

# Add user app
RUN adduser -s /bin/sh -h /home/app -u 1000 -D app
USER app
WORKDIR /home/app

FROM base AS builder
COPY --from=ghcr.io/astral-sh/uv:0.11.14@sha256:1025398289b62de8269e70c45b91ffa37c373f38118d7da036fb8bb8efc85d97 /uv /usr/local/bin/uv
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy UV_PYTHON_DOWNLOADS=never
# Install packages into /home/app/.venv
COPY backend/pyproject.toml backend/uv.lock /home/app/
RUN uv sync --frozen --no-dev --no-install-project

FROM base

# update PATH environment variable
ENV PATH=/home/app/.venv/bin:$PATH
ENV PYTHONUNBUFFERED=1
ENV PRODUCTION_ENV=1
ENV DJANGO_SETTINGS_MODULE=nctucourse.settings.production

# copy only the dependencies installation from the 1st stage image
COPY --from=builder /home/app/.venv /home/app/.venv
COPY backend/ /home/app/
WORKDIR /home/app

RUN python manage.py collectstatic --noinput --clear

# crawler sources, run via `python manage.py crawl` (after collectstatic so crawler edits keep that layer cached)
COPY crawler/ /home/app/crawler/

EXPOSE 8000
CMD ["gunicorn", "--workers=4", "--error-logfile", "-", "--access-logfile", "-", "--bind=0.0.0.0:8000", "nctucourse.wsgi"]
