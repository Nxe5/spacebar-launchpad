# Verifying Release Authenticity

This guide explains how to verify that releases are authentic and uploaded by Spacebar Labs.

## Quick Verification

### 1. Download Release Files

Download from the official GitHub releases page:
- https://github.com/your-org/spacebar-launchpad/releases

### 2. Import Public Key

```bash
# Download the public key
curl -O https://raw.githubusercontent.com/your-org/spacebar-launchpad/main/docs/security/spacebar-labs-public-key.asc

# Import it
gpg --import spacebar-labs-public-key.asc
```

### 3. Verify Signature

```bash
# For macOS
gpg --verify spacebar-launchpad-1.0.1.dmg.asc spacebar-launchpad-1.0.1.dmg

# For Windows
gpg --verify spacebar-launchpad-1.0.1.exe.asc spacebar-launchpad-1.0.1.exe

# For Linux
gpg --verify spacebar-launchpad-1.0.1.AppImage.asc spacebar-launchpad-1.0.1.AppImage
```

**Expected output:**
```
gpg: Signature made [date]
gpg:                using RSA key [key-id]
gpg: Good signature from "Spacebar Labs <your@email.com>"
```

If you see "Good signature", the file is authentic!

### 4. Verify Checksums

```bash
# Download checksums.txt and checksums.txt.asc
# Verify checksums signature first
gpg --verify checksums.txt.asc checksums.txt

# Then verify your file
shasum -a 256 spacebar-launchpad-1.0.1.dmg
# Compare with value in checksums.txt
```

## What Each Method Proves

### GPG Signatures
- **Proves**: File was signed by Spacebar Labs
- **Protects**: Against tampering and unauthorized modifications
- **Free**: Works on all platforms

### Checksums
- **Proves**: File integrity (not corrupted)
- **Protects**: Against download errors
- **Note**: Does not prove authenticity (anyone can create checksums)

### Platform Code Signing (if enabled)
- **macOS**: Shows "Developer ID: Spacebar Labs" in System Settings
- **Windows**: Shows "Verified publisher: Spacebar Labs"
- **Proves**: Official release from verified developer
- **Cost**: Requires paid certificates

## Trusting the Public Key

The public key is available from multiple sources:
1. **GitHub repository**: `docs/security/spacebar-labs-public-key.asc`
2. **GitHub releases**: Attached to each release
3. **GitHub profile**: SSH and GPG keys section (if added)

You can verify the key fingerprint matches across all sources.

## Troubleshooting

### "No public key"
```
gpg: Can't check signature: No public key
```
**Solution**: Import the public key first (see step 2 above)

### "Bad signature"
```
gpg: BAD signature from "Spacebar Labs"
```
**Solution**: 
- File may be corrupted - re-download
- File may not be from Spacebar Labs - do not install
- Contact security@spacebarlabs.com if unsure

### "WARNING: This key is not certified"
This is normal for keys you haven't personally verified. The signature is still valid if it says "Good signature".

## Security Best Practices

1. ✅ Always verify signatures before installing
2. ✅ Download only from official GitHub releases
3. ✅ Check checksums match published values
4. ✅ Report suspicious files immediately
5. ❌ Never install from untrusted sources
6. ❌ Never skip verification steps

