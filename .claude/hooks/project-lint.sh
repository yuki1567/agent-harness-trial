#!/bin/bash
docker compose exec -T web pnpm -s lint:fix "${1#"$PWD"/}"
