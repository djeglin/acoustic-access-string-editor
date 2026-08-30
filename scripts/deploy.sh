#!/bin/bash

# Load environment variables from .env
if [ -f .env ]; then
  export $(grep -v '^#' .env | xargs)
fi

# Check required variables
if [ -z "$ACOUSTIC_API_KEY" ]; then
  echo "Error: Missing ACOUSTIC_API_KEY in .env file"
  exit 1
fi

echo "Building..."
npm run build

echo "Preparing assets for deployment..."
mv dist/index.html dist/assets/
sed -i '' 's|./assets/||g' dist/assets/index.html

echo "Deploying to Acoustic..."
wchtools push -A -w --dir dist --url "$ACOUSTIC_API_URL" --user "$ACOUSTIC_API_USER" --password "$ACOUSTIC_API_PASS"

echo ""
echo "Deployment complete!"
