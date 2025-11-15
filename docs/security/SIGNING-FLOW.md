# GPG Signing Flow - How It Works

## Complete Signing Process

### Step 1: Setup (One Time)

```
You (Developer)                    GitHub                    Users
     |                                |                        |
     | 1. Create GPG key pair        |                        |
     |    (private + public)         |                        |
     |                                |                        |
     | 2. Export public key          |                        |
     |    (spacebar-labs-            |                        |
     |     public-key.asc)           |                        |
     |                                |                        |
     | 3. Upload public key ─────────>|                        |
     |                                |                        |
     |                                | 4. Public key stored   |
     |                                |    on GitHub           |
     |                                |                        |
     |                                | 5. Users can download  |
     |                                |    public key           |
```

### Step 2: Creating a Release

```
You run: npm run release

1. Script builds app files:
   - spacebar-launchpad-1.0.1.dmg
   - spacebar-launchpad-1.0.1.exe
   - spacebar-launchpad-1.0.1.AppImage

2. Script signs each file with YOUR PRIVATE KEY:
   gpg --armor --detach-sign file.dmg
   
   Creates:
   - file.dmg.asc (signature file)

3. Script generates checksums:
   - checksums.txt (SHA256 hashes)
   - checksums.txt.asc (signed checksums)

4. Script uploads to GitHub release:
   - All app files
   - All signature files (.asc)
   - checksums.txt
   - checksums.txt.asc
```

### Step 3: User Verification

```
User downloads release:

1. Downloads:
   - spacebar-launchpad-1.0.1.dmg
   - spacebar-launchpad-1.0.1.dmg.asc

2. Gets your public key:
   - From GitHub: https://github.com/your-org/spacebar-launchpad
   - Or from: docs/security/spacebar-labs-public-key.asc

3. Imports public key:
   gpg --import spacebar-labs-public-key.asc

4. Verifies signature:
   gpg --verify spacebar-launchpad-1.0.1.dmg.asc \
       spacebar-launchpad-1.0.1.dmg

5. Result:
   ✅ "Good signature from Spacebar Labs" → Safe to install
   ❌ "BAD signature" → DO NOT INSTALL (file tampered!)
```

## Technical Details

### What Happens When You Sign

```
Original File: spacebar-launchpad-1.0.1.dmg
                ↓
         [Your Private Key]
                ↓
         GPG Signing Process
                ↓
    Signature: file.dmg.asc
```

The signature is a cryptographic proof that:
- The file was signed by someone with your private key
- The file hasn't been modified since signing
- Only you (with the private key) could have created this signature

### What Happens When User Verifies

```
File + Signature: file.dmg + file.dmg.asc
                        ↓
              [Your Public Key]
                        ↓
              GPG Verification
                        ↓
         ✅ Match = Authentic
         ❌ No Match = Tampered
```

The verification checks:
- Does the signature match the file?
- Was the signature created with the corresponding private key?
- Has the file been modified since signing?

## Security Properties

### What Signing Proves

✅ **Authenticity**: File came from you (Spacebar Labs)
✅ **Integrity**: File hasn't been tampered with
✅ **Non-repudiation**: You can't deny signing it (only you have private key)

### What Signing Does NOT Do

❌ **Encryption**: Files are not encrypted (anyone can read them)
❌ **Access Control**: Doesn't prevent downloading
❌ **Platform Trust**: Doesn't replace macOS/Windows code signing certificates

## Key Storage

### Private Key (Your Computer)
- Location: `~/.gnupg/private-keys-v1.d/`
- **NEVER SHARE THIS**
- Protected by your passphrase
- Used to sign files

### Public Key (Shared)
- Location: `docs/security/spacebar-labs-public-key.asc`
- **Safe to share publicly**
- Uploaded to GitHub
- Users download to verify signatures

## Automatic Signing in Release Script

When you run `npm run release`:

```typescript
// 1. Build files
const buildFiles = await buildAllPlatforms(version);

// 2. Sign all files
execSync('npm run sign', { cwd: rootDir });

// 3. Find signature files
const signatureFiles = buildFiles
  .map(file => `${file}.asc`)
  .filter(file => existsSync(file));

// 4. Upload everything
await createGitHubRelease(version, notes, [
  ...buildFiles,      // App files
  ...signatureFiles,  // Signatures
  checksumsFile,      // Checksums
  checksumsSigFile   // Signed checksums
]);
```

## Why This Matters

### For You (Developer)
- Users know releases are from you
- Prevents malicious actors from distributing fake versions
- Builds trust in your open source project

### For Users
- Can verify files are authentic
- Can detect if files were tampered with
- Can trust the source of the software

## Next Steps

1. **Add public key to GitHub**: https://github.com/settings/keys
2. **Create your first signed release**: `npm run release`
3. **Users can verify**: They'll see "Verified" badges on releases

