# Release Scripts

## Setup Signing (First Time)

Before creating your first release, set up code signing:

```bash
./scripts/setup-signing.sh
```

This will:
- Check for GPG installation
- Generate a GPG key if needed
- Export your public key to `docs/security/spacebar-labs-public-key.asc`
- Provide instructions for adding the key to GitHub

## create-release.ts

Automated release creation script that:

1. **Checks current version** from `package.json`
2. **Prompts for new version** and validates it's higher
3. **Updates package.json** with new version
4. **Builds for all platforms** (macOS, Windows, Linux)
5. **Signs all release files** with GPG and generates checksums
6. **Creates GitHub release** with built files and signatures

### Usage

```bash
npm run release
```

### Requirements

- **GitHub CLI (gh)**: For automatic release creation
  - Install: https://cli.github.com/
  - Authenticate: `gh auth login`
- **GPG**: For signing release files (free, open source)
  - Install: `brew install gnupg` (macOS) or `apt-get install gnupg` (Linux)
  - Setup: Run `./scripts/setup-signing.sh` first
- **Git repository**: Must have a GitHub remote configured
- **Clean git state**: Recommended (script will warn if uncommitted changes)
- **Code signing certificates** (optional, for platform signing):
  - macOS: Apple Developer account ($99/year)
  - Windows: Code signing certificate (~$200-400/year)

### What it does

1. Shows current version from `package.json`
2. **Checks for uncommitted changes** (warns if found)
3. Prompts for new version (must be higher, e.g., `1.0.1`)
4. Updates `package.json` version
5. **Commits version bump** to git
6. Prompts for release notes
7. **Builds from current files on disk** (not from git)
8. Builds for macOS, Windows, and Linux
9. Finds built files in `dist/` directory
10. **Signs all files with GPG** and generates checksums
11. **Creates git tag** `v{version}`
12. Creates GitHub release (draft) with tag `v{version}`
13. Uploads all built files + signatures + checksums
14. Asks if you want to publish the release

### Important Notes

⚠️ **The release is built from your CURRENT FILES ON DISK, not from git.**

This means:
- If you have uncommitted changes, they WILL be included in the release
- The release might not match what's in your git repository
- **Best practice**: Commit all changes before running the release script

The script will:
- ✅ Automatically commit the version bump in `package.json`
- ✅ Create a git tag for the release
- ⚠️ Warn you if you have uncommitted changes

### Build Output

The script looks for these file types in `dist/`:
- **macOS**: `.dmg`, `.zip`
- **Windows**: `.exe`, `.zip`
- **Linux**: `.AppImage`, `.deb`, `.rpm`

### Signing Output

For each release file, the script creates:
- **`.asc` file**: GPG signature (e.g., `spacebar-launchpad-1.0.1.dmg.asc`)
- **`checksums.txt`**: SHA256 checksums for all files
- **`checksums.txt.asc`**: GPG signature for checksums file

All signature files are automatically uploaded to the GitHub release.

### GitHub Release

If GitHub CLI is installed:
- Creates draft release automatically
- Uploads all build files
- Prompts to publish

If GitHub CLI is not installed:
- Provides manual instructions
- Shows GitHub release URL
- Lists files to upload

### Example

```bash
$ npm run release

🎯 Create Release Script
==================================================

📋 Current version: 1.0.0

📝 Enter new version (e.g., 1.0.1): 1.0.1

📦 Version will be updated from 1.0.0 to 1.0.1
Continue? (y/n): y

📝 Updating package.json...
✅ Updated version to 1.0.1

📝 Release Notes
Enter release notes (press Enter twice when done):
- Bug fixes
- Performance improvements

📦 Building for all platforms...
Building for mac...
✅ Built for mac: 1 file(s)
Building for win...
✅ Built for win: 1 file(s)
Building for linux...
✅ Built for linux: 1 file(s)

🚀 Creating GitHub release...
Repository: spacebar-labs/spacebar-launchpad
Version: 1.0.1
Using GitHub CLI (gh)
✅ Release created!

📝 Publish release now? (y/n): y
✅ Release published!

==================================================
✅ Release process completed!
Version: 1.0.0 → 1.0.1
GitHub release: v1.0.1
```

