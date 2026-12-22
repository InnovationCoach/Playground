#!/usr/bin/env bash
# Isolated Staging Deployment Script for SPARK Headless Blender (bpy) Worker
#
# SAFETY RULES:
# - Deploys ONLY to an isolated Cloud Run staging service (`spark-tinker-bpy-staging`).
# - NEVER modifies live production hosting, Firestore, or production functions.
# - Requires explicit human execution with STAGING_PROJECT_ID and TINKER_BPY_SECRET set.
# - When TINKER_BPY_URL is unset, SPARK TinkerStudio cleanly runs in local Three.js mode
#   and never misrepresents the Blender worker as connected.

set -euo pipefail

PROJECT_ID="${STAGING_PROJECT_ID:?Set STAGING_PROJECT_ID to your isolated staging GCP project}"
REGION="${STAGING_REGION:-asia-southeast1}"
SERVICE_NAME="${STAGING_SERVICE_NAME:-spark-tinker-bpy-staging}"
SECRET_NAME="${TINKER_SECRET_NAME:-TINKER_BPY_SECRET}"

echo "Building & deploying isolated Blender worker to Cloud Run staging:"
echo "  Project : ${PROJECT_ID}"
echo "  Region  : ${REGION}"
echo "  Service : ${SERVICE_NAME}"

gcloud run deploy "${SERVICE_NAME}" \
  --project "${PROJECT_ID}" \
  --region "${REGION}" \
  --source "./services/tinker-bpy" \
  --memory "2Gi" \
  --cpu "2" \
  --timeout "60s" \
  --min-instances "0" \
  --max-instances "3" \
  --concurrency "4" \
  --set-secrets "TINKER_BPY_SECRET=${SECRET_NAME}:latest" \
  --allow-unauthenticated

SERVICE_URL="$(gcloud run services describe "${SERVICE_NAME}" --project "${PROJECT_ID}" --region "${REGION}" --format='value(status.url)')"
echo ""
echo "Staging Blender worker ready at: ${SERVICE_URL}"
echo "Health check: curl -s ${SERVICE_URL}/health"
echo "Set TINKER_BPY_URL=${SERVICE_URL} and TINKER_BPY_SECRET in your STAGING API secrets only."
