#!/bin/bash
# deploy.sh — Automated deploy script for AI Writing Assistant
set -euo pipefail

PROJECT_NAME="ai-writing-assistant"
BUILD_ENV=${1:-docker}

echo "Deploying ${PROJECT_NAME} (${BUILD_ENV})..."

if [ "${BUILD_ENV}" = "railway" ]; then
  echo "Building and deploying to Railway..."
  npm ci
  npm run build
  npm run build:server
  railway up --detach
  echo "Deployed to Railway"

elif [ "${BUILD_ENV}" = "docker" ]; then
  TAG="${DOCKER_TAG:-${PROJECT_NAME}:latest}"
  SMOKE_SECRET="${JWT_SECRET:-smoke-test-only-ephemeral-secret-32bytes}"
  echo "Building Docker image: ${TAG}..."
  docker build -t "${TAG}" .
  echo "Running smoke test against /api/health..."
  CONTAINER_ID=$(docker run -d -p 3001:3000 -e "JWT_SECRET=${SMOKE_SECRET}" "${TAG}")
  trap 'docker stop "${CONTAINER_ID}" >/dev/null 2>&1 || true; docker rm "${CONTAINER_ID}" >/dev/null 2>&1 || true' EXIT
  sleep 5
  if curl -sf http://127.0.0.1:3001/api/health > /dev/null; then
    echo "Smoke test passed (/api/health)"
  else
    echo "Smoke test failed (/api/health)"
    exit 1
  fi
  echo "Image ready: ${TAG}"

else
  echo "Unknown target: ${BUILD_ENV}. Use 'railway' or 'docker'."
  exit 1
fi
