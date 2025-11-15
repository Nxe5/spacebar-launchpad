#!/bin/bash
# Setup Script for Code Signing
# This script helps set up GPG and code signing certificates

set -e

echo "🔐 Code Signing Setup"
echo "===================="
echo ""

# Check for GPG
if ! command -v gpg &> /dev/null; then
    echo "❌ GPG is not installed."
    echo "Install GPG:"
    echo "  macOS: brew install gnupg"
    echo "  Linux: sudo apt-get install gnupg"
    echo "  Windows: Download from https://www.gpg4win.org/"
    exit 1
fi

echo "✅ GPG is installed"
echo ""

# Check for existing GPG keys
echo "Checking for existing GPG keys..."
KEYS=$(gpg --list-secret-keys --keyid-format LONG 2>/dev/null | grep -c "sec" || echo "0")

if [ "$KEYS" -eq "0" ]; then
    echo "⚠️  No GPG keys found."
    echo ""
    echo "Would you like to generate a new GPG key? (y/n)"
    read -r response
    if [[ "$response" =~ ^([yY][eE][sS]|[yY])$ ]]; then
        echo ""
        echo "Generating GPG key..."
        echo "You will be prompted for:"
        echo "  - Key type: RSA (4096 bits recommended)"
        echo "  - Expiration: Choose based on your needs"
        echo "  - Name and email: Use your GitHub email"
        echo ""
        gpg --full-generate-key
        
        echo ""
        echo "✅ GPG key generated!"
    else
        echo "Skipping GPG key generation."
    fi
else
    echo "✅ Found $KEYS GPG key(s)"
    echo ""
    echo "Your GPG keys:"
    gpg --list-secret-keys --keyid-format LONG
fi

echo ""
echo "📝 Exporting public key..."
KEY_ID=$(gpg --list-secret-keys --keyid-format LONG 2>/dev/null | grep "sec" | head -1 | awk '{print $2}' | cut -d'/' -f2)

if [ -z "$KEY_ID" ]; then
    echo "❌ Could not find GPG key ID"
    exit 1
fi

echo "Using key: $KEY_ID"
gpg --armor --export "$KEY_ID" > docs/security/spacebar-labs-public-key.asc

echo "✅ Public key exported to: docs/security/spacebar-labs-public-key.asc"
echo ""
echo "📋 Next steps:"
echo "1. Add this public key to GitHub:"
echo "   - Go to: https://github.com/settings/keys"
echo "   - Click 'New GPG key'"
echo "   - Paste the contents of docs/security/spacebar-labs-public-key.asc"
echo ""
echo "2. (Optional) Set GPG_SIGNING_KEY environment variable:"
echo "   export GPG_SIGNING_KEY=\"$KEY_ID\""
echo ""
echo "3. (Optional) For code signing certificates:"
echo "   macOS: Set CSC_LINK, CSC_KEY_PASSWORD, APPLE_ID, APPLE_APP_SPECIFIC_PASSWORD"
echo "   Windows: Set CSC_LINK, CSC_KEY_PASSWORD"
echo ""

