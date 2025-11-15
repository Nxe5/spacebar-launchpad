# Security & Verification

This directory contains security-related files for verifying releases.

## Public GPG Key

The public GPG key for Spacebar Labs is available at:
- `spacebar-labs-public-key.asc` - Import this key to verify release signatures

### Import Public Key

```bash
gpg --import docs/security/spacebar-labs-public-key.asc
```

### Verify Release Files

After importing the key, verify any release file:

```bash
# Download both the file and its .asc signature
gpg --verify spacebar-launchpad-1.0.1.dmg.asc spacebar-launchpad-1.0.1.dmg
```

Expected output:
```
gpg: Signature made [date]
gpg: using RSA key [key-id]
gpg: Good signature from "Spacebar Labs <your@email.com>"
```

## Checksums

Each release includes a `checksums.txt` file with SHA256 checksums for all release files.

### Verify Checksums

```bash
# macOS/Linux
shasum -a 256 -c checksums.txt

# Windows (PowerShell)
Get-FileHash spacebar-launchpad-1.0.1.exe -Algorithm SHA256
# Compare with value in checksums.txt
```

## Code Signing

### macOS

Signed releases show "Developer ID: Spacebar Labs" in System Settings.

Verify signature:
```bash
codesign --verify --verbose spacebar-launchpad.app
spctl --assess --verbose spacebar-launchpad.app
```

### Windows

Signed installers show "Verified publisher: Spacebar Labs".

Verify signature:
```powershell
Get-AuthenticodeSignature spacebar-launchpad-1.0.1.exe
```

## Reporting Security Issues

If you find a security vulnerability, please report it to: security@spacebarlabs.com

Do not open public issues for security vulnerabilities.

