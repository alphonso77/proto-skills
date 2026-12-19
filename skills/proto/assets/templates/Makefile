# Common tasks. `make help` lists them.
SHELL := /bin/bash
.DEFAULT_GOAL := help

help: ## Show this help
	@grep -E '^[a-zA-Z_-]+:.*?## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-16s\033[0m %s\n", $$1, $$2}'

install: ## Install all workspace dependencies
	npm install

env: ## Create .env from .env.example if missing
	@test -f .env || cp .env.example .env

# --- Host runtime: system Node, Postgres from Docker (or your own local server) ---
preflight: env ## Check the ports in .env are free (or held by our own containers)
	@node scripts/preflight.mjs

db-up: preflight ## Start only Postgres in Docker
	docker compose up -d postgres

db-down: ## Stop Postgres
	docker compose down

migrate: env ## Apply pending migrations
	npm run db:migrate

dev: preflight ## Run API and web dev servers on the host (Ctrl-C stops both)
	@trap 'kill 0' SIGINT; npm run dev:api & npm run dev:web & wait

# --- Docker runtime: everything in containers ---
dev-docker: preflight ## Build and run the full stack in Docker
	docker compose --profile full up --build

down: ## Stop all containers
	docker compose --profile full down

# --- Quality gates (same as CI) ---
check: ## Lint, typecheck and test
	npm run check

test: ## Run tests
	npm test

adr: ## Create a new ADR: make adr title="Use X for Y"
	npm run adr -- new "$(title)"

.PHONY: help install env preflight db-up db-down migrate dev dev-docker down check test adr
