# GPG Passphrase Troubleshooting

## Issue: Passphrase Keeps Asking After Matching

If GPG keeps asking for your passphrase even after both entries match, try these solutions:

### Solution 1: Check Passphrase Requirements

GPG has minimum requirements:
- **Minimum length**: Usually 8+ characters (but longer is better)
- **Complexity**: Mix of letters, numbers, and symbols recommended
- **No common words**: Avoid dictionary words

Try a passphrase like:
- `MyApp2024!SigningKey`
- `SpacebarLabs#Release2024`
- `SBL-2024-Release-Key!`

### Solution 2: Check for Hidden Characters

Sometimes invisible characters can cause issues:
- **Leading/trailing spaces**: Make sure there are no extra spaces
- **Special characters**: Some terminals don't handle certain characters well
- **Copy/paste issues**: If you copied the passphrase, try typing it manually

### Solution 3: Use a Simpler Passphrase First

For testing, try a simple but valid passphrase:
- At least 8 characters
- Mix of uppercase, lowercase, numbers
- Example: `Test1234!`

Once the key is created, you can change the passphrase later.

### Solution 4: Check Terminal/Input Method

- **Terminal encoding**: Make sure your terminal supports UTF-8
- **Input method**: Try typing directly instead of copy/paste
- **Terminal type**: Some terminals have issues - try a different terminal

### Solution 5: Generate Key with Batch Mode (Advanced)

If interactive mode keeps failing, you can use a batch file:

Create `gpg-batch.txt`:
```
%no-protection
Key-Type: RSA
Key-Length: 4096
Subkey-Type: RSA
Subkey-Length: 4096
Name-Real: Spacebar Labs
Name-Email: your@email.com
Expire-Date: 0
%commit
```

Then run:
```bash
gpg --batch --generate-key gpg-batch.txt
```

**Note**: This creates a key WITHOUT a passphrase (less secure but works for testing). You can add a passphrase later.

### Solution 6: Add Passphrase Later

If you need to proceed, you can:
1. Generate key without passphrase (using batch mode above)
2. Add passphrase later: `gpg --edit-key YOUR_KEY_ID` then `passwd`

### Solution 7: Check GPG Version/Configuration

Some GPG versions have different requirements:
```bash
gpg --version
```

If you're on macOS with Homebrew GPG, make sure it's properly configured.

## After Key Creation

Once your key is created successfully, you can:

1. **Change the passphrase**:
   ```bash
   gpg --edit-key YOUR_KEY_ID
   # Then type: passwd
   ```

2. **Add additional email addresses**:
   ```bash
   gpg --edit-key YOUR_KEY_ID
   # Then type: adduid
   ```

3. **List your keys**:
   ```bash
   gpg --list-secret-keys --keyid-format LONG
   ```

## Quick Fix: Generate Without Passphrase (For Testing)

If you just need to get started and can add security later:

```bash
# Create batch file
cat > /tmp/gpg-batch.txt << EOF
%no-protection
Key-Type: RSA
Key-Length: 4096
Subkey-Type: RSA
Subkey-Length: 4096
Name-Real: Spacebar Labs
Name-Email: your@email.com
Expire-Date: 0
%commit
EOF

# Generate key
gpg --batch --generate-key /tmp/gpg-batch.txt

# Clean up
rm /tmp/gpg-batch.txt
```

**Important**: Keys without passphrases are less secure. Add one later with `gpg --edit-key`.

