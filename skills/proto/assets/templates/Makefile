# Common tasks. `make help` lists them.
SHELL := /bin/bash
.DEFAULT_GOAL := help
-include .env
API_PORT ?= __API_PORT__
__IF_MOBILE__
METRO_PORT ?= __METRO_PORT__
__END_IF__

help: ## Show this help
	@grep -E '^[a-zA-Z_-]+:.*?## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-16s\033[0m %s\n", $$1, $$2}'

install: ## Install all workspace dependencies
	npm install

env: ## Create .env from .env.example if missing
	@test -f .env || cp .env.example .env

# --- Host runtime: system Node, Postgres from Docker (or your own local server) ---
preflight: env ## Check the API and web ports in .env are free
	@node scripts/preflight.mjs

db-up: env ## Start only Postgres in Docker
	@node scripts/preflight.mjs db
	docker compose up -d postgres

db-down: ## Stop Postgres
	docker compose down

migrate: env ## Apply pending migrations
	npm run db:migrate

dev: preflight ## Run API and web dev servers on the host (Ctrl-C stops both)
	@trap 'kill 0' SIGINT; npm run dev:api & npm run dev:web & wait

# --- Docker runtime: everything in containers ---
dev-docker: env ## Build and run the full stack in Docker
	@node scripts/preflight.mjs api web db --docker
	docker compose --profile full up --build

down: ## Stop all containers
	docker compose --profile full down

__IF_MOBILE__
# --- Mobile: Expo Go on a phone on the same Wi-Fi ---
mobile: env ## Start Expo for the phone; prints the API URL the phone will use, then a QR code
	@node scripts/preflight.mjs metro
	@IP=$$( (route -n get default 2>/dev/null | awk '/interface:/{print $$2}' | xargs -I{} ipconfig getifaddr {} 2>/dev/null) || true ); \
	[ -n "$$IP" ] || IP=$$(hostname -I 2>/dev/null | awk '{print $$1}'); \
	export EXPO_PUBLIC_API_URL=$${EXPO_PUBLIC_API_URL:-http://$$IP:$(API_PORT)}; \
	echo "Phone API URL: $$EXPO_PUBLIC_API_URL   (override: EXPO_PUBLIC_API_URL=... make mobile)"; \
	npm run start -w @__APP_NAME__/mobile -- --port $(METRO_PORT)
.PHONY: mobile

__END_IF__
# --- Quality gates (same as CI) ---
check: ## Lint, typecheck and test
	npm run check

test: ## Run tests
	npm test

adr: ## Create a new ADR: make adr title="Use X for Y"
	npm run adr -- new "$(title)"

.PHONY: help install env preflight db-up db-down migrate dev dev-docker down check test adr
