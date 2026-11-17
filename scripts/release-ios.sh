#!/usr/bin/env bash
#
# Build the iOS app locally with EAS (no cloud build minutes) and upload it to
# App Store Connect, where it lands in TestFlight for internal testers.
#
#   npm run release:ios            build + upload
#   SKIP_UPLOAD=1 npm run release:ios   build only
#
# Signing is local (eas.json credentialsSource "local"): the Apple Distribution
# certificate backed up in ~/.appstoreconnect/signing, and an App Store profile
# that scripts/asc-profile.rb fetches or creates with the App Store Connect API
# key (it also registers the bundle ID the first time). The build number is
# kept by EAS (appVersionSource "remote") and bumped on every build.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$PROJECT_DIR"

# App Store Connect IDs: from the environment, or from .env.asc (gitignored).
if [[ -f .env.asc ]]; then set -a; source .env.asc; set +a; fi
export ASC_API_KEY_ID="${ASC_API_KEY_ID:?Set ASC_API_KEY_ID (your App Store Connect API key ID)}"
export ASC_API_ISSUER_ID="${ASC_API_ISSUER_ID:?Set ASC_API_ISSUER_ID (your App Store Connect issuer ID)}"
export ASC_KEY_PATH="$HOME/.appstoreconnect/private_keys/AuthKey_${ASC_API_KEY_ID}.p8"
SIGNING_DIR="$HOME/.appstoreconnect/signing"

BUNDLE_ID=$(node -p "require('./app.json').expo.ios.bundleIdentifier")
export APP_NAME=$(node -p "require('./app.json').expo.name")

echo "Fetching App Store profile for $BUNDLE_ID..."
mkdir -p credentials
ruby "$SCRIPT_DIR/asc-profile.rb" "$BUNDLE_ID" credentials/appstore.mobileprovision >/dev/null
cp "$SIGNING_DIR/apple_distribution.p12" credentials/dist.p12
P12_PASSWORD=$(cat "$SIGNING_DIR/apple_distribution.p12.password")
P12_PASSWORD="$P12_PASSWORD" node -e '
require("fs").writeFileSync("credentials.json", JSON.stringify({ ios: {
  provisioningProfilePath: "credentials/appstore.mobileprovision",
  distributionCertificate: { path: "credentials/dist.p12", password: process.env.P12_PASSWORD },
} }, null, 2) + "\n");'

IPA_PATH="$PROJECT_DIR/build-$(date +%Y%m%d-%H%M%S).ipa"
echo "Starting local EAS build..."
npx eas-cli@latest build -p ios --local --profile production --non-interactive --output "$IPA_PATH"

if [[ "${SKIP_UPLOAD:-}" == "1" ]]; then
  echo "Built $IPA_PATH (upload skipped)."
  exit 0
fi

echo "Uploading $IPA_PATH to App Store Connect..."
"$SCRIPT_DIR/upload-ipa-to-asc.sh" "$IPA_PATH"
echo "Done. The build shows up in TestFlight after Apple finishes processing (about 10-20 min)."
