#!/usr/bin/env bash
set -euo pipefail

DEFAULT_ASC_API_KEY_ID=""  # set ASC_API_KEY_ID in your environment or .env
DEFAULT_ASC_API_ISSUER_ID=""  # set ASC_API_ISSUER_ID in your environment or .env

load_env_file() {
  local env_file="$1"
  if [[ -f "$env_file" ]]; then
    set -a
    # shellcheck source=/dev/null
    . "$env_file"
    set +a
  fi
}

usage() {
  cat <<'USAGE'
Usage:
  scripts/upload-ipa-to-asc.sh /path/to/app.ipa

Auth (choose one):
  1) App Store Connect API key (recommended):
     export ASC_API_KEY_ID="ABC123XYZ"
     export ASC_API_ISSUER_ID="11223344-5566-7788-99AA-BBCCDDEEFF00"
     # Private key must exist at:
     #   ~/.appstoreconnect/private_keys/AuthKey_<ASC_API_KEY_ID>.p8
     # Optionally load from env file:
     #   export ASC_ENV_FILE=".env.asc"  # defaults to .env.asc if present
     #
     # If Transporter fails with Broken pipe / read timeout, try:
     #   export ASC_TRANSPORT=HTTP
     # or: export ASC_TRANSPORT=Signiant ASC_NUM_STREAMS=1
     # JVM heap (optional): export ASC_ITMS_XMX=3906m

  2) Apple ID + app-specific password:
     export ASC_USERNAME="you@example.com"
     export ASC_APP_SPECIFIC_PASSWORD="xxxx-xxxx-xxxx-xxxx"

Examples:
  ASC_API_KEY_ID=... ASC_API_ISSUER_ID=... \
    scripts/upload-ipa-to-asc.sh build.ipa

  ASC_USERNAME=... ASC_APP_SPECIFIC_PASSWORD=... \
    scripts/upload-ipa-to-asc.sh build.ipa
USAGE
}

if [[ ${1:-} == "-h" || ${1:-} == "--help" || $# -lt 1 ]]; then
  usage
  exit 1
fi

IPA_PATH="$1"

if [[ ! -f "$IPA_PATH" ]]; then
  echo "Error: IPA file not found: $IPA_PATH" >&2
  exit 1
fi

if [[ -n "${ASC_ENV_FILE:-}" ]]; then
  load_env_file "$ASC_ENV_FILE"
elif [[ -f ".env.asc" ]]; then
  load_env_file ".env.asc"
fi

if [[ -z "${ASC_API_KEY_ID:-}" && -n "${DEFAULT_ASC_API_KEY_ID:-}" ]]; then
  ASC_API_KEY_ID="$DEFAULT_ASC_API_KEY_ID"
fi

if [[ -z "${ASC_API_ISSUER_ID:-}" && -n "${DEFAULT_ASC_API_ISSUER_ID:-}" ]]; then
  ASC_API_ISSUER_ID="$DEFAULT_ASC_API_ISSUER_ID"
fi

if [[ "${IPA_PATH##*.}" != "ipa" ]]; then
  echo "Warning: file does not end with .ipa: $IPA_PATH" >&2
fi

if ! command -v xcrun >/dev/null 2>&1; then
  echo "Error: xcrun not found. Install Xcode Command Line Tools." >&2
  exit 1
fi

has_itms() {
  xcrun -f iTMSTransporter >/dev/null 2>&1
}

has_altool() {
  xcrun -f altool >/dev/null 2>&1
}

if [[ -n "${ASC_API_KEY_ID:-}" && -n "${ASC_API_ISSUER_ID:-}" ]]; then
  if ! has_itms; then
    echo "Error: iTMSTransporter not found in this Xcode install." >&2
    exit 1
  fi

  KEY_PATH="$HOME/.appstoreconnect/private_keys/AuthKey_${ASC_API_KEY_ID}.p8"
  if [[ ! -f "$KEY_PATH" ]]; then
    echo "Error: API key file not found at $KEY_PATH" >&2
    echo "Place your .p8 key there, then retry." >&2
    exit 1
  fi

  # Transporter defaults try several delivery methods with high parallelism; flaky
  # networks often show java.net.SocketException: Broken pipe on multipart parts.
  # Optional env (see usage below): ASC_TRANSPORT, ASC_NUM_STREAMS, ASC_ITMS_XMX
  echo "Uploading IPA via iTMSTransporter (API key)..."
  ITMS_COMMAND=(iTMSTransporter)
  if [[ -n "${ASC_ITMS_XMX:-}" ]]; then
    ITMS_COMMAND+=("-Xmx${ASC_ITMS_XMX}")
  fi
  ITMS_ARGS=(
    -m upload
    -assetFile "$IPA_PATH"
    -apiKey "$ASC_API_KEY_ID"
    -apiIssuer "$ASC_API_ISSUER_ID"
    -v informational
  )
  if [[ -n "${ASC_TRANSPORT:-}" ]]; then
    ITMS_ARGS+=(-t "$ASC_TRANSPORT")
  fi
  if [[ -n "${ASC_NUM_STREAMS:-}" ]]; then
    ITMS_ARGS+=(-numStreams "$ASC_NUM_STREAMS")
  fi
  ITMS_COMMAND+=("${ITMS_ARGS[@]}")

  if xcrun "${ITMS_COMMAND[@]}"; then
    exit 0
  fi
  echo "" >&2
  echo "iTMSTransporter upload failed (often network: VPN, Wi‑Fi, proxy, or too many parallel streams)." >&2
  echo "Try: ASC_TRANSPORT=HTTP \"$0\" \"$IPA_PATH\"" >&2
  echo "Or: ASC_TRANSPORT=Signiant ASC_NUM_STREAMS=1 \"$0\" \"$IPA_PATH\"" >&2
  echo "Or: ASC_UPLOAD_VIA=eas npm run release:ios  (uses eas submit instead of Transporter)" >&2
  exit 1
fi

if [[ -n "${ASC_USERNAME:-}" && -n "${ASC_APP_SPECIFIC_PASSWORD:-}" ]]; then
  if ! has_altool; then
    echo "Error: altool not found in this Xcode install." >&2
    echo "Use API key auth instead (ASC_API_KEY_ID/ASC_API_ISSUER_ID)." >&2
    exit 1
  fi

  echo "Uploading IPA via altool (Apple ID)..."
  xcrun altool \
    --upload-app \
    --type ios \
    --file "$IPA_PATH" \
    --username "$ASC_USERNAME" \
    --password "$ASC_APP_SPECIFIC_PASSWORD"
  exit 0
fi

echo "Error: Missing credentials." >&2
usage
exit 1
