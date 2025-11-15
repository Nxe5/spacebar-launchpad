#!/usr/bin/env node
/**
 * Sign Release Files
 * 
 * Signs release files with GPG and generates checksums
 */

import { readFileSync, writeFileSync, readdirSync, statSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { execSync } from 'child_process';
import { createHash } from 'crypto';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const rootDir = join(__dirname, '..');

interface SigningResult {
  file: string;
  signature: string;
  checksum: string;
  success: boolean;
  error?: string;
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

// Check if GPG is available
function hasGPG(): boolean {
  try {
    execSync('gpg --version', { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

// Get GPG key ID (from environment or default key)
function getGPGKeyId(): string | null {
  // Check environment variable first
  const envKey = process.env.GPG_SIGNING_KEY;
  if (envKey) {
    return envKey;
  }

  // Try to get default key
  try {
    const output = execSync('gpg --list-secret-keys --keyid-format LONG', { encoding: 'utf-8' });
    const match = output.match(/sec\s+rsa\d+\/([A-F0-9]+)/);
    if (match) {
      return match[1];
    }
  } catch {
    // No GPG key found
  }

  return null;
}

// Sign file with GPG
function signFile(filePath: string, keyId?: string): { signature: string; success: boolean; error?: string } {
  try {
    const keyArg = keyId ? `--default-key ${keyId}` : '';
    const signaturePath = `${filePath}.asc`;
    
    execSync(`gpg --armor --detach-sign ${keyArg} "${filePath}"`, {
      stdio: 'pipe',
    });

    const signature = readFileSync(signaturePath, 'utf-8');
    return { signature, success: true };
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : 'Unknown error';
    return { signature: '', success: false, error: errorMsg };
  }
}

// Generate SHA256 checksum
function generateChecksum(filePath: string): string {
  const fileBuffer = readFileSync(filePath);
  const hashSum = createHash('sha256');
  hashSum.update(fileBuffer);
  return hashSum.digest('hex');
}

// Find all release files
function findReleaseFiles(baseDir: string = join(rootDir, 'dist')): string[] {
  const files: string[] = [];

  try {
    const entries = readdirSync(baseDir);

    for (const entry of entries) {
      const filePath = join(baseDir, entry);
      const stats = statSync(filePath);

      if (stats.isFile()) {
        const ext = entry.toLowerCase();
        if (
          ext.endsWith('.dmg') ||
          ext.endsWith('.zip') ||
          ext.endsWith('.exe') ||
          ext.endsWith('.appimage') ||
          ext.endsWith('.deb') ||
          ext.endsWith('.rpm')
        ) {
          // Skip signature files
          if (!ext.endsWith('.asc')) {
            files.push(filePath);
          }
        }
      } else if (stats.isDirectory()) {
        const subFiles = findReleaseFiles(filePath);
        files.push(...subFiles);
      }
    }
  } catch (err) {
    // Directory might not exist
  }

  return files;
}

// Main function
async function main() {
  log('\n🔐 Sign Release Files', 'bright');
  log('='.repeat(50), 'bright');

  // Check for GPG
  if (!hasGPG()) {
    error('GPG is not installed. Please install GPG to sign releases.');
  }

  // Get GPG key
  const keyId = getGPGKeyId();
  if (!keyId) {
    warning('No GPG key found. Using default key.');
    info('Set GPG_SIGNING_KEY environment variable to use a specific key.');
  } else {
    info(`Using GPG key: ${keyId}`);
  }

  // Find release files
  log('\n📦 Finding release files...', 'bright');
  const files = findReleaseFiles();

  if (files.length === 0) {
    error('No release files found in dist/ directory.');
  }

  info(`Found ${files.length} file(s) to sign:`);
  files.forEach(file => {
    const relativePath = file.replace(rootDir + '/', '');
    info(`  - ${relativePath}`);
  });

  // Sign files and generate checksums
  log('\n🔏 Signing files...', 'bright');
  const results: SigningResult[] = [];
  const checksums: Array<{ file: string; checksum: string }> = [];

  for (const file of files) {
    const fileName = file.split('/').pop() || file;
    info(`Signing ${fileName}...`);

    // Sign with GPG
    const signResult = signFile(file, keyId || undefined);
    
    // Generate checksum
    const checksum = generateChecksum(file);

    checksums.push({
      file: fileName,
      checksum,
    });

    if (signResult.success) {
      success(`✅ Signed: ${fileName}`);
      results.push({
        file: fileName,
        signature: signResult.signature,
        checksum,
        success: true,
      });
    } else {
      warning(`⚠️  Failed to sign ${fileName}: ${signResult.error}`);
      results.push({
        file: fileName,
        signature: '',
        checksum,
        success: false,
        error: signResult.error,
      });
    }
  }

  // Generate checksums file
  log('\n📝 Generating checksums file...', 'bright');
  const checksumsContent = checksums
    .map(({ file, checksum }) => `${checksum}  ${file}`)
    .join('\n');

  const checksumsPath = join(rootDir, 'dist', 'checksums.txt');
  writeFileSync(checksumsPath, checksumsContent + '\n', 'utf-8');
  success(`✅ Checksums saved to: ${checksumsPath.replace(rootDir + '/', '')}`);

  // Sign checksums file
  const checksumsSignResult = signFile(checksumsPath, keyId || undefined);
  if (checksumsSignResult.success) {
    success('✅ Signed checksums file');
  }

  // Summary
  log('\n' + '='.repeat(50), 'bright');
  const successCount = results.filter(r => r.success).length;
  const failCount = results.filter(r => !r.success).length;

  if (successCount > 0) {
    success(`Successfully signed ${successCount} file(s)`);
  }
  if (failCount > 0) {
    warning(`Failed to sign ${failCount} file(s)`);
  }

  log('\n📋 Files created:');
  results.forEach(result => {
    if (result.success) {
      info(`  ✅ ${result.file}.asc (signature)`);
    }
  });
  info(`  ✅ checksums.txt`);
  info(`  ✅ checksums.txt.asc (signature)`);

  log('\n');
}

// Run
main().catch((err) => {
  error(`Unexpected error: ${err}`);
  process.exit(1);
});

