# Code Signing Setup Guide

Complete guide for setting up code signing for Spacebar Launchpad releases.

## Overview

We use a multi-layered signing approach:

1. **GPG Signatures** (Free, Required)
   - Signs all release files
   - Works on all platforms
   - Users can verify authenticity

2. **Platform Code Signing** (Optional, Paid)
   - macOS: Apple Developer certificate
   - Windows: Code signing certificate
   - Provides OS-level trust indicators

3. **Checksums** (Free, Automatic)
   - SHA256 checksums for integrity verification
   - Included with every release

## Quick Start

### 1. Run Setup Script

```bash
./scripts/setup-signing.sh
```

This will:
- Check GPG installation
- Generate GPG key if needed
- Export public key
- Provide next steps

### 2. Add GPG Key to GitHub

1. Go to: https://github.com/settings/keys
2. Click "New GPG key"
3. Paste contents of `docs/security/spacebar-labs-public-key.asc`
4. Save

### 3. (Optional) Set Environment Variables

For GPG key selection:
```bash
export GPG_SIGNING_KEY="your-key-id"
```

For platform code signing (if you have certificates):
```bash
# macOS
export CSC_LINK="build/certificate.p12"
export CSC_KEY_PASSWORD="your-password"
export APPLE_ID="your@email.com"
export APPLE_APP_SPECIFIC_PASSWORD="xxxx-xxxx-xxxx-xxxx"

# Windows
export CSC_LINK="build/certificate.p12"
export CSC_KEY_PASSWORD="your-password"
```

### 4. Create Release

```bash
npm run release
```

The script will automatically:
- Sign all files with GPG
- Generate checksums
- Upload signatures to GitHub

## GPG Key Management

### Generate New Key

```bash
gpg --full-generate-key
```

Choose:
- **Key type**: RSA (4096 bits recommended)
- **Expiration**: Based on your needs (or no expiration)
- **Name**: Spacebar Labs
- **Email**: Your GitHub email

### List Keys

```bash
gpg --list-secret-keys --keyid-format LONG
```

### Export Public Key

```bash
gpg --armor --export YOUR_KEY_ID > docs/security/spacebar-labs-public-key.asc
```

### Set Default Key

```bash
export GPG_SIGNING_KEY="YOUR_KEY_ID"
```

Or add to `~/.bashrc` or `~/.zshrc`:
```bash
export GPG_SIGNING_KEY="YOUR_KEY_ID"
```

## Platform Code Signing

### macOS

**Requirements:**
- Apple Developer account ($99/year)
- Xcode installed

**Steps:**

1. **Create Certificate:**
   - Xcode → Preferences → Accounts
   - Select your Apple ID
   - Click "Manage Certificates"
   - Click "+" → "Developer ID Application"

2. **Export Certificate:**
   - Keychain Access → My Certificates
   - Find "Developer ID Application: Spacebar Labs"
   - Right-click → Export
   - Save as `build/certificate.p12`
   - Set a password

3. **Create App-Specific Password:**
   - https://appleid.apple.com
   - Sign in → App-Specific Passwords
   - Generate new password
   - Save it securely

4. **Set Environment Variables:**
   ```bash
   export CSC_LINK="build/certificate.p12"
   export CSC_KEY_PASSWORD="your-certificate-password"
   export APPLE_ID="your@email.com"
   export APPLE_APP_SPECIFIC_PASSWORD="xxxx-xxxx-xxxx-xxxx"
   ```

5. **Test:**
   ```bash
   npm run build:mac
   ```

### Windows

**Requirements:**
- Code signing certificate from:
  - DigiCert (~$400/year)
  - Sectigo (~$200/year)
  - GlobalSign (~$300/year)

**Steps:**

1. **Purchase Certificate:**
   - Choose a certificate authority
   - Complete verification process
   - Download certificate

2. **Export Certificate:**
   - Export as `.p12` or `.pfx` format
   - Set a password
   - Save as `build/certificate.p12`

3. **Set Environment Variables:**
   ```bash
   export CSC_LINK="build/certificate.p12"
   export CSC_KEY_PASSWORD="your-certificate-password"
   ```

4. **Test:**
   ```bash
   npm run build:win
   ```

## Verification

After creating a release, verify signatures:

```bash
# Sign files
npm run sign

# Verify a signature
gpg --verify dist/spacebar-launchpad-1.0.1.dmg.asc dist/spacebar-launchpad-1.0.1.dmg
```

Expected output:
```
gpg: Good signature from "Spacebar Labs <your@email.com>"
```

## Troubleshooting

### "No secret key"
- Make sure GPG key is generated
- Check key ID with `gpg --list-secret-keys`
- Set `GPG_SIGNING_KEY` environment variable

### "Certificate not found"
- Check `CSC_LINK` points to correct file
- Verify certificate password is correct
- For macOS, ensure certificate is in Keychain

### "Notarization failed"
- Check Apple ID and app-specific password
- Verify certificate is valid
- Check internet connection (notarization requires online)

## Security Best Practices

1. **Never commit certificates** to git
2. **Store certificates securely** (password manager, encrypted storage)
3. **Use app-specific passwords** for Apple services
4. **Rotate keys periodically** (especially if compromised)
5. **Keep private keys private** (never share or upload)

## File Structure

```
.
├── build/
│   ├── certificate.p12      # Code signing cert (gitignored)
│   └── ...
├── docs/
│   └── security/
│       ├── spacebar-labs-public-key.asc  # Public GPG key (committed)
│       ├── README.md
│       ├── SETUP.md          # This file
│       └── VERIFICATION.md   # User verification guide
└── scripts/
    ├── setup-signing.sh      # Initial setup
    ├── sign-release.ts       # Signing script
    └── create-release.ts     # Release script (includes signing)
```

