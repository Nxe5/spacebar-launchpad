# Update System Configuration

## How Updates Work

The application uses `electron-updater` to check for and install updates. Here's what it checks:

### 1. Current Version
- Reads from `package.json` → `"version": "1.0.0"`
- This is the version currently installed on the user's machine

### 2. Latest Version
- Queries the configured update server/feed
- Compares versions using semantic versioning (semver)
- If `latest > current`, an update is available

### 3. Version Comparison
- Uses semver rules: `1.0.1 > 1.0.0`, `1.1.0 > 1.0.9`, etc.
- Only checks for newer versions (won't downgrade)

## Configuration Options

### Option 1: GitHub Releases (Recommended)

**Best for:** Open source projects, easy setup, free hosting

1. Create releases on GitHub with version tags (e.g., `v1.0.1`)
2. Upload platform-specific installers (`.dmg`, `.exe`, `.AppImage`)
3. Configure in `UpdateService.ts`:

```typescript
autoUpdater.setFeedURL({
  provider: 'github',
  owner: 'your-org',           // Your GitHub username/org
  repo: 'spacebar-launchpad',   // Your repository name
  private: false,               // Set to true if private repo
});
```

**Requirements:**
- GitHub releases must be public (or use GitHub token for private)
- Release tags must match version format (e.g., `v1.0.1` or `1.0.1`)
- Upload installers for each platform you support

### Option 2: Custom JSON Feed Server

**Best for:** Full control, custom branding, private releases

1. Host a JSON file with update metadata:

```json
{
  "version": "1.0.1",
  "releaseDate": "2024-01-15T00:00:00.000Z",
  "releaseNotes": "Bug fixes and improvements",
  "path": "releases/1.0.1",
  "sha512": "...",
  "files": [
    {
      "url": "https://your-server.com/releases/1.0.1/spacebar-launchpad-1.0.1.dmg",
      "sha512": "abc123...",
      "size": 12345678
    }
  ]
}
```

2. Configure in `UpdateService.ts`:

```typescript
autoUpdater.setFeedURL({
  url: 'https://your-server.com/updates/latest.json',
});
```

### Option 3: Generic Provider

**Best for:** Custom update servers with specific requirements

```typescript
autoUpdater.setFeedURL({
  provider: 'generic',
  url: 'https://your-update-server.com/updates',
});
```

## Platform-Specific Files

When building releases, you need to upload installers for each platform:

- **macOS**: `.dmg` or `.zip` files
- **Windows**: `.exe` (NSIS installer) or `.zip`
- **Linux**: `.AppImage`, `.deb`, or `.rpm`

electron-updater automatically selects the correct file based on the user's platform.

## Version Format

The version in `package.json` must follow semantic versioning:
- Format: `MAJOR.MINOR.PATCH` (e.g., `1.0.0`, `1.0.1`, `1.1.0`, `2.0.0`)
- GitHub releases can use `v1.0.1` or `1.0.1` (both work)

## Testing Updates

1. **Development**: Updates are disabled (only checks in production)
2. **Production Build**: Create a release with a higher version number
3. **Test**: Install the older version, then check for updates

## Security

- Updates are verified using SHA512 checksums
- GitHub releases are automatically signed
- Custom servers should provide checksums for verification

## Current Status

⚠️ **Update server is not configured yet** - The update mechanism is ready but won't check for updates until you configure one of the options above in `UpdateService.ts`.

