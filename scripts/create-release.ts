#!/usr/bin/env node
/**
 * Create Release Script
 * 
 * This script:
 * 1. Checks current version from package.json
 * 2. Prompts for new version number
 * 3. Updates package.json
 * 4. Builds for all platforms (macOS, Windows, Linux)
 * 5. Creates GitHub release with built files
 */

import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { execSync } from 'child_process';
import { gte, valid } from 'semver';
import readline from 'readline';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const rootDir = join(__dirname, '..');

interface PackageJson {
  name: string;
  version: string;
  [key: string]: any;
}

// Colors for terminal output
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
};

function log(message: string, color: keyof typeof colors = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function error(message: string) {
  log(`❌ ${message}`, 'red');
  process.exit(1);
}

function success(message: string) {
  log(`✅ ${message}`, 'green');
}

function info(message: string) {
  log(`ℹ️  ${message}`, 'cyan');
}

function warning(message: string) {
  log(`⚠️  ${message}`, 'yellow');
}

// Read package.json
function readPackageJson(): PackageJson {
  const packagePath = join(rootDir, 'package.json');
  try {
    const content = readFileSync(packagePath, 'utf-8');
    return JSON.parse(content);
  } catch (err) {
    error(`Failed to read package.json: ${err}`);
  }
}

// Write package.json
function writePackageJson(pkg: PackageJson): void {
  const packagePath = join(rootDir, 'package.json');
  try {
    writeFileSync(packagePath, JSON.stringify(pkg, null, 2) + '\n', 'utf-8');
  } catch (err) {
    error(`Failed to write package.json: ${err}`);
  }
}

// Prompt for user input
function prompt(question: string): Promise<string> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

// Validate version format
function validateVersion(version: string): boolean {
  return valid(version) !== null;
}

// Check if git tag exists for version
function tagExists(version: string): boolean {
  try {
    const tag = `v${version}`;
    execSync(`git rev-parse -q --verify "refs/tags/${tag}"`, { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

// Check if new version is higher or if current version hasn't been released
function isVersionValid(current: string, newVersion: string): boolean {
  // If releasing current version, check if tag exists
  if (newVersion === current) {
    return !tagExists(newVersion);
  }
  // Otherwise, must be higher
  return gte(newVersion, current) && newVersion !== current;
}

// Get GitHub repo info from git remote
function getGitHubRepo(): { owner: string; repo: string } | null {
  try {
    const remoteUrl = execSync('git remote get-url origin', { encoding: 'utf-8' }).trim();
    
    // Handle both SSH and HTTPS formats
    // SSH: git@github.com:owner/repo.git
    // HTTPS: https://github.com/owner/repo.git
    const match = remoteUrl.match(/(?:github\.com[/:]|@github\.com:)([^/]+)\/([^/]+?)(?:\.git)?$/);
    
    if (match) {
      return {
        owner: match[1],
        repo: match[2].replace(/\.git$/, ''),
      };
    }
    
    return null;
  } catch (err) {
    return null;
  }
}

// Check if GitHub CLI is installed
function hasGitHubCLI(): boolean {
  try {
    execSync('gh --version', { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

// Check if git is clean (no uncommitted changes)
function isGitClean(): boolean {
  try {
    const status = execSync('git status --porcelain', { encoding: 'utf-8' }).trim();
    return status === '';
  } catch {
    return false;
  }
}

// Recursively find built files in dist directory
function findBuiltFiles(version: string, baseDir: string = join(rootDir, 'dist')): string[] {
  const files: string[] = [];
  
  try {
    const entries = readdirSync(baseDir);
    
    for (const entry of entries) {
      const filePath = join(baseDir, entry);
      const stats = statSync(filePath);
      
      if (stats.isFile()) {
        // Check if file matches common release file patterns
        const ext = entry.toLowerCase();
        if (
          ext.endsWith('.dmg') ||           // macOS
          ext.endsWith('.zip') ||            // macOS/Windows/Linux
          ext.endsWith('.exe') ||            // Windows
          ext.endsWith('.appimage') ||        // Linux
          ext.endsWith('.deb') ||             // Linux
          ext.endsWith('.rpm')                // Linux
        ) {
          files.push(filePath);
        }
      } else if (stats.isDirectory()) {
        // Recursively search subdirectories
        const subFiles = findBuiltFiles(version, filePath);
        files.push(...subFiles);
      }
    }
  } catch (err) {
    // Directory might not exist yet, that's okay
  }
  
  return files;
}

// Build for all platforms
async function buildAllPlatforms(version: string): Promise<string[]> {
  log('\n📦 Building for all platforms...', 'bright');
  
  const platforms = [
    { name: 'mac', script: 'build:mac' },
    { name: 'win', script: 'build:win' },
    { name: 'linux', script: 'build:linux' },
  ];
  
  const buildStartTime = Date.now();
  const buildFiles: string[] = [];
  const seenFiles = new Set<string>();
  
  for (const platform of platforms) {
    info(`Building for ${platform.name}...`);
    try {
      // Build for specific platform
      execSync(`npm run ${platform.script}`, {
        cwd: rootDir,
        stdio: 'inherit',
      });
      
      // Find newly built files (only files created after build started)
      const allFiles = findBuiltFiles(version);
      const newFiles = allFiles.filter(file => {
        try {
          const stats = statSync(file);
          // Include files created after build started
          return stats.mtimeMs >= buildStartTime;
        } catch {
          return false;
        }
      });
      
      // Add unique files only
      for (const file of newFiles) {
        if (!seenFiles.has(file)) {
          seenFiles.add(file);
          buildFiles.push(file);
        }
      }
      
      if (newFiles.length > 0) {
        success(`✅ Built for ${platform.name}: ${newFiles.length} file(s)`);
        newFiles.forEach(file => {
          const relativePath = file.replace(rootDir + '/', '');
          info(`   - ${relativePath}`);
        });
      } else {
        warning(`⚠️  No release files found for ${platform.name} in dist/`);
      }
    } catch (err) {
      warning(`⚠️  Failed to build for ${platform.name}: ${err}`);
      // Continue with other platforms
    }
  }
  
  return buildFiles;
}

// Create GitHub release
async function createGitHubRelease(version: string, releaseNotes: string, files: string[]): Promise<void> {
  log('\n🚀 Creating GitHub release...', 'bright');
  
  const repo = getGitHubRepo();
  if (!repo) {
    error('Could not determine GitHub repository. Make sure you have a git remote configured.');
  }
  
  info(`Repository: ${repo!.owner}/${repo!.repo}`);
  info(`Version: ${version}`);
  
  if (hasGitHubCLI()) {
    // Use GitHub CLI
    info('Using GitHub CLI (gh)');
    
    try {
      // Create release with GitHub CLI
      const tag = `v${version}`;
      const releaseNotesFile = join(rootDir, 'RELEASE_NOTES.md');
      writeFileSync(releaseNotesFile, releaseNotes, 'utf-8');
      
      // Create draft release first
      execSync(
        `gh release create ${tag} --title "v${version}" --notes-file ${releaseNotesFile} --draft`,
        { cwd: rootDir, stdio: 'inherit' }
      );
      
      // Upload files
      if (files.length > 0) {
        info('Uploading release files...');
        for (const file of files) {
          try {
            execSync(`gh release upload ${tag} "${file}"`, { cwd: rootDir, stdio: 'inherit' });
            success(`Uploaded: ${file}`);
          } catch (err) {
            warning(`Failed to upload ${file}: ${err}`);
          }
        }
      }
      
      // Publish release
      const publish = await prompt('\n📝 Publish release now? (y/n): ');
      if (publish.toLowerCase() === 'y') {
        execSync(`gh release edit ${tag} --draft=false`, { cwd: rootDir, stdio: 'inherit' });
        success('Release published!');
      } else {
        info('Release created as draft. Publish it later with:');
        info(`  gh release edit ${tag} --draft=false`);
      }
      
      // Clean up
      try {
        execSync(`rm ${releaseNotesFile}`);
      } catch {}
      
    } catch (err) {
      error(`Failed to create GitHub release: ${err}`);
    }
  } else {
    // Fallback: instructions for manual release
    warning('GitHub CLI (gh) not found. Please install it or create release manually.');
    info('\nTo create release manually:');
    info(`1. Go to https://github.com/${repo!.owner}/${repo!.repo}/releases/new`);
    info(`2. Tag: v${version}`);
    info(`3. Title: v${version}`);
    info(`4. Description:\n${releaseNotes}`);
    info(`5. Upload files from dist/ directory`);
    info('\nOr install GitHub CLI: https://cli.github.com/');
  }
}

// Main function
async function main() {
  log('\n🎯 Create Release Script', 'bright');
  log('='.repeat(50), 'bright');
  
  // Check git status
  const hasUncommittedChanges = !isGitClean();
  if (hasUncommittedChanges) {
    warning('⚠️  You have uncommitted changes.');
    info('The release will be built from your current files on disk, not from git.');
    info('This means the release might not match what\'s in your repository.');
    log('');
    const action = await prompt('What would you like to do? (c=commit all, s=skip, a=abort): ');
    
    if (action.toLowerCase() === 'c') {
      // Commit all changes
      log('\n📝 Committing all changes...', 'bright');
      try {
        execSync('git add -A', { cwd: rootDir, stdio: 'pipe' });
        const commitMessage = await prompt('Enter commit message (or press Enter for default): ');
        const message = commitMessage.trim() || 'chore: prepare for release';
        execSync(`git commit -m "${message}"`, { cwd: rootDir, stdio: 'inherit' });
        success('All changes committed');
      } catch (err) {
        error(`Failed to commit changes: ${err}`);
      }
    } else if (action.toLowerCase() === 's') {
      warning('Proceeding with uncommitted changes. Release may not match git state.');
    } else {
      info('Aborted. Please commit your changes first.');
      process.exit(0);
    }
  }
  
  // Read current version
  const pkg = readPackageJson();
  const currentVersion = pkg.version;
  
  log(`\n📋 Current version: ${currentVersion}`, 'cyan');
  
  // Prompt for new version
  let newVersion: string;
  let validVersion = false;
  
  while (!validVersion) {
    newVersion = await prompt('\n📝 Enter new version (e.g., 1.0.1): ');
    
    if (!validateVersion(newVersion)) {
      error(`Invalid version format: ${newVersion}`);
      continue;
    }
    
    // Check if version is valid
    if (!isVersionValid(currentVersion, newVersion)) {
      if (newVersion === currentVersion) {
        if (tagExists(newVersion)) {
          error(`Version ${newVersion} has already been released (tag v${newVersion} exists)`);
          info(`Current version: ${currentVersion}`);
          info(`To release this version, create a new version first, or delete the tag if needed.`);
        } else {
          // This shouldn't happen, but just in case
          error(`Cannot release version ${newVersion}`);
        }
      } else {
        error(`New version (${newVersion}) must be higher than current version (${currentVersion})`);
      }
      continue;
    }
    
    // Warn if releasing current version
    if (newVersion === currentVersion) {
      info(`⚠️  Releasing current version ${currentVersion} (no tag exists yet)`);
    }
    
    validVersion = true;
  }
  
  // Confirm
  if (newVersion === currentVersion) {
    log(`\n📦 Releasing current version: ${newVersion}`, 'yellow');
  } else {
    log(`\n📦 Version will be updated from ${currentVersion} to ${newVersion}`, 'yellow');
  }
  const confirm = await prompt('Continue? (y/n): ');
  if (confirm.toLowerCase() !== 'y') {
    info('Aborted.');
    process.exit(0);
  }
  
  // Update package.json (only if version changed)
  if (newVersion !== currentVersion) {
    log('\n📝 Updating package.json...', 'bright');
    pkg.version = newVersion!;
    writePackageJson(pkg);
    success(`Updated version to ${newVersion}`);
    
    // Commit version bump
    log('\n📝 Committing version bump...', 'bright');
    try {
      execSync(`git add package.json`, { cwd: rootDir, stdio: 'pipe' });
      execSync(`git commit -m "chore: bump version to ${newVersion}"`, { 
        cwd: rootDir, 
        stdio: 'pipe' 
      });
      success(`Committed version bump to ${newVersion}`);
    } catch (err) {
      warning(`Failed to commit version bump: ${err}`);
      const proceed = await prompt('Continue without committing? (y/n): ');
      if (proceed.toLowerCase() !== 'y') {
        info('Aborted. Please commit manually.');
        process.exit(0);
      }
    }
  } else {
    info(`Using current version ${currentVersion} (no version bump needed)`);
  }
  
  // Prompt for release notes
  log('\n📝 Release Notes', 'bright');
  info('Enter release notes (press Enter twice when done):');
  const releaseNotes: string[] = [];
  let emptyLineCount = 0;
  
  while (emptyLineCount < 2) {
    const line = await prompt('');
    if (line === '') {
      emptyLineCount++;
    } else {
      emptyLineCount = 0;
      releaseNotes.push(line);
    }
  }
  
  // Add verification instructions to release notes
  const verificationNote = `

---

## 🔐 Verification

All release files are signed with GPG. To verify authenticity:

1. Import the public key:
   \`\`\`bash
   gpg --import docs/security/spacebar-labs-public-key.asc
   \`\`\`

2. Verify signatures:
   \`\`\`bash
   gpg --verify spacebar-launchpad-${newVersion}.dmg.asc spacebar-launchpad-${newVersion}.dmg
   \`\`\`

3. Verify checksums:
   \`\`\`bash
   shasum -a 256 -c checksums.txt
   \`\`\`

See [Verification Guide](docs/security/VERIFICATION.md) for details.
`;

  const releaseNotesText = releaseNotes.length > 0 
    ? releaseNotes.join('\n') + verificationNote
    : `Release ${newVersion}${verificationNote}`;
  
  // Build for all platforms
  const buildFiles = await buildAllPlatforms(newVersion!);
  
  if (buildFiles.length === 0) {
    warning('No build files found. Release will be created without files.');
    const proceed = await prompt('Continue anyway? (y/n): ');
    if (proceed.toLowerCase() !== 'y') {
      info('Aborted.');
      process.exit(0);
    }
  } else {
    info(`\nFound ${buildFiles.length} build file(s) to upload:`);
    buildFiles.forEach(file => info(`  - ${file}`));
  }
  
  // Sign release files
  log('\n🔐 Signing release files...', 'bright');
  try {
    execSync('npm run sign', { cwd: rootDir, stdio: 'inherit' });
    success('Files signed successfully');
    
    // Add signature files to upload list
    const signatureFiles = buildFiles
      .map(file => `${file}.asc`)
      .filter(file => existsSync(file));
    
    // Add checksums file
    const checksumsFile = join(rootDir, 'dist', 'checksums.txt');
    const checksumsSigFile = join(rootDir, 'dist', 'checksums.txt.asc');
    
    if (existsSync(checksumsFile)) {
      buildFiles.push(checksumsFile);
    }
    if (existsSync(checksumsSigFile)) {
      buildFiles.push(checksumsSigFile);
    }
    
    buildFiles.push(...signatureFiles);
  } catch (err) {
    warning(`Failed to sign files: ${err}`);
    const proceed = await prompt('Continue without signatures? (y/n): ');
    if (proceed.toLowerCase() !== 'y') {
      info('Aborted.');
      process.exit(0);
    }
  }
  
  // Create git tag
  log('\n🏷️  Creating git tag...', 'bright');
  let tagCreated = false;
  try {
    const tag = `v${newVersion}`;
    execSync(`git tag -a ${tag} -m "Release ${newVersion}"`, { 
      cwd: rootDir, 
      stdio: 'pipe' 
    });
    success(`Created git tag: ${tag}`);
    tagCreated = true;
    
    // Push tag (optional)
    const pushTag = await prompt('\n📤 Push tag to remote? (y/n): ');
    if (pushTag.toLowerCase() === 'y') {
      execSync(`git push origin ${tag}`, { cwd: rootDir, stdio: 'inherit' });
      success('Tag pushed to remote');
    } else {
      info('Tag created locally. Push later with:');
      info(`  git push origin v${newVersion}`);
    }
  } catch (err) {
    warning(`Failed to create git tag: ${err}`);
    const proceed = await prompt('Continue without tag? (y/n): ');
    if (proceed.toLowerCase() !== 'y') {
      info('Aborted.');
      process.exit(0);
    }
  }
  
  // Create GitHub release
  await createGitHubRelease(newVersion!, releaseNotesText, buildFiles);
  
  // Summary
  log('\n' + '='.repeat(50), 'bright');
  success('Release process completed!');
  info(`Version: ${currentVersion} → ${newVersion}`);
  if (tagCreated) {
    info(`Git tag: v${newVersion}`);
  }
  info(`GitHub release: v${newVersion}`);
  log('');
  info('📝 Important notes:');
  info('  - Release was built from CURRENT FILES ON DISK (not from git)');
  
  // Check final git status
  const finalUncommittedChanges = !isGitClean();
  if (finalUncommittedChanges) {
    warning('  ⚠️  You still have uncommitted changes');
    warning('  ⚠️  Release may not match git state');
  } else {
    success('  ✅ All changes are committed');
  }
  
  info('  - Version bump was committed to git');
  if (tagCreated) {
    info('  - Git tag was created for this release');
  }
  log('\n');
}

// Run
main().catch((err) => {
  error(`Unexpected error: ${err}`);
  process.exit(1);
});

