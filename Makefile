SHELL := /bin/bash
.DEFAULT_GOAL := ayuda

.PHONY: ayuda instalar hooks db backend frontend migrar cargar-demo formato formato-check lint tipos pruebas build contrato contrato-check check docker-up docker-down docker-migrar

ayuda:
	@echo "instalar hooks db migrar cargar-demo backend frontend formato formato-check lint tipos pruebas build contrato contrato-check check docker-up docker-migrar docker-down"

instalar:
	cd backend && uv sync
	cd frontend && npm install
	$(MAKE) contrato

hooks:
	prek install

db:
	docker compose up -d --wait db

backend:
	cd backend && uv run python manage.py runserver 127.0.0.1:8000

frontend:
	cd frontend && npm run dev

migrar:
	cd backend && uv run python manage.py migrate

cargar-demo:
	cd backend && uv run python manage.py cargar_datos_demo

formato:
	cd backend && uv run ruff check --fix . && uv run ruff format .
	cd frontend && npm run format

formato-check:
	cd backend && uv run ruff format --check .
	cd frontend && npm run format:check

lint:
	cd backend && uv run ruff check .
	cd frontend && npm run lint

tipos:
	cd frontend && npm run typecheck

pruebas:
	cd backend && uv run python manage.py test
	cd frontend && npm test

build:
	cd frontend && npm run build

contrato:
	cd backend && uv run python manage.py spectacular --file ../documentacion/contratos/openapi.yaml --validate --fail-on-warn
	cd frontend && npm run api:generar

contrato-check: contrato
	git diff --exit-code -- documentacion/contratos/openapi.yaml frontend/src/compartido/api/esquema.d.ts

check: formato-check lint
	cd backend && uv run python manage.py check
	cd backend && uv run python manage.py makemigrations --check --dry-run
	$(MAKE) contrato tipos pruebas build

docker-up:
	docker compose up --build -d --wait

docker-migrar:
	docker compose run --rm backend .venv/bin/python manage.py migrate

docker-down:
	docker compose down
