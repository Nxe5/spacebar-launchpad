# Code Signing & Verification Guide

This document explains how releases are signed and how users can verify authenticity.

## Signing Methods

### 1. GPG Signatures (Recommended for Open Source)

**Free and works on all platforms**

- All release files are signed with GPG
- Users can verify signatures to confirm files are from Spacebar Labs
- GitHub automatically includes GPG signatures in releases

### 2. Platform Code Signing (Optional)

**Requires paid certificates**

- **macOS**: Apple Developer certificate ($99/year)
- **Windows**: Code signing certificate (varies, ~$200-400/year)
- **Linux**: Not typically required

### 3. Checksums

**Basic integrity verification**

- SHA256 checksums for all release files
- Users can verify file integrity
- Included in release notes

## For Developers: Setting Up Signing

### GPG Setup

1. **Generate GPG key** (if you don't have one):
   ```bash
   gpg --full-generate-key
   ```
   - Choose RSA, 4096 bits
   - Set expiration (or no expiration)
   - Use your email associated with GitHub

2. **Export public key**:
   ```bash
   gpg --armor --export YOUR_EMAIL > public-key.asc
   ```

3. **Add to GitHub**:
   - Go to GitHub Settings → SSH and GPG keys
   - Add new GPG key
   - Paste the contents of `public-key.asc`

4. **Configure signing in release script**:
   - The release script will automatically use your GPG key
   - Make sure `GPG_SIGNING_KEY` environment variable is set (optional)

### Code Signing Certificates (Optional)

#### macOS

1. **Get Apple Developer account** ($99/year)
2. **Create certificate**:
   - Xcode → Preferences → Accounts → Manage Certificates
   - Create "Developer ID Application" certificate
3. **Export certificate**:
   ```bash
   # Export from Keychain Access
   # Save as: build/certificate.p12
   ```
4. **Set environment variables**:
   ```bash
   export APPLE_ID="your@email.com"
   export APPLE_APP_SPECIFIC_PASSWORD="xxxx-xxxx-xxxx-xxxx"
   export CSC_LINK="build/certificate.p12"
   export CSC_KEY_PASSWORD="your-certificate-password"
   ```

#### Windows

1. **Purchase code signing certificate** from:
   - DigiCert
   - Sectigo
   - GlobalSign
2. **Export certificate**:
   ```bash
   # Export as .p12 or .pfx
   # Save as: build/certificate.p12
   ```
3. **Set environment variables**:
   ```bash
   export CSC_LINK="build/certificate.p12"
   export CSC_KEY_PASSWORD="your-certificate-password"
   ```

## For Users: Verifying Releases

### Verify GPG Signature

1. **Import public key**:
   ```bash
   # Download from GitHub releases or repository
   gpg --import spacebar-labs-public-key.asc
   ```

2. **Verify signature**:
   ```bash
   # For macOS
   gpg --verify spacebar-launchpad-1.0.1.dmg.asc spacebar-launchpad-1.0.1.dmg
   
   # For Windows
   gpg --verify spacebar-launchpad-1.0.1.exe.asc spacebar-launchpad-1.0.1.exe
   
   # For Linux
   gpg --verify spacebar-launchpad-1.0.1.AppImage.asc spacebar-launchpad-1.0.1.AppImage
   ```

3. **Expected output**:
   ```
   gpg: Signature made [date]
   gpg: using RSA key [key-id]
   gpg: Good signature from "Spacebar Labs <your@email.com>"
   ```

### Verify Checksums

1. **Download checksums file** from release
2. **Verify file**:
   ```bash
   # macOS/Linux
   shasum -a 256 spacebar-launchpad-1.0.1.dmg
   # Compare with checksums.txt
   
   # Windows (PowerShell)
   Get-FileHash spacebar-launchpad-1.0.1.exe -Algorithm SHA256
   ```

### Platform-Specific Verification

#### macOS

- **Signed apps**: Show "Developer ID: Spacebar Labs" in System Settings
- **Notarized apps**: No "unidentified developer" warning
- **Check signature**:
  ```bash
  codesign --verify --verbose spacebar-launchpad.app
  spctl --assess --verbose spacebar-launchpad.app
  ```

#### Windows

- **Signed installers**: Show "Verified publisher: Spacebar Labs"
- **Check signature**:
  ```powershell
  Get-AuthenticodeSignature spacebar-launchpad-1.0.1.exe
  ```

## Security Best Practices

1. **Always verify signatures** before installing
2. **Download from official releases** on GitHub
3. **Check checksums** match the published values
4. **Report suspicious files** if signatures don't verify

## Public Key

The public GPG key is available at:
- GitHub releases (attached to each release)
- Repository: `docs/security/spacebar-labs-public-key.asc`
- GitHub profile: SSH and GPG keys section

Key fingerprint: (will be shown after first release)

