#!/bin/bash

# Load environment variables from .env
if [ -f .env ]; then
  export $(grep -v '^#' .env | xargs)
fi

# Check required variables
if [ -z "$ACOUSTIC_API_URL" ] || [ -z "$ACOUSTIC_API_KEY" ]; then
  echo "Error: Missing ACOUSTIC_API_URL or ACOUSTIC_API_KEY in .env file"
  exit 1
fi

echo "Building..."
npm run build

echo "Preparing assets..."
npm run prepare-deploy

echo "Deploying to Acoustic..."
wchtools push -A --dir ./wch-assets \
  --url "$ACOUSTIC_API_URL" \
  --user "AcousticAPIKey" \
  --password "$ACOUSTIC_API_KEY"

echo ""
echo "Done! Extension URL:"
echo "https://content-eu-1.content-cms.com/741c4d56-3b59-4052-a4f2-7f605f25b4a0/dxresources/query-editor/index.html"
