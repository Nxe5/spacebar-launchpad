# GPG Key Generation Guide

## Quick Start

Run this command in your terminal:
```bash
gpg --full-generate-key
```

## Step-by-Step Instructions

When you run the command, you'll see prompts. Here's what to enter:

### 1. Key Type
```
Please select what kind of key you want:
   (1) RSA and RSA (default)
   (2) DSA and Elgamal
   (3) DSA (sign only)
   (4) RSA (sign only)
   (9) ECC (sign and encrypt) *default*
  (10) ECC (sign only)
  (14) Existing key from card
Your selection?
```
**Enter:** `1` (or just press Enter for RSA and RSA)

### 2. Key Size
```
RSA keys may be between 1024 and 4096 bits long.
What keysize do you want? (3072)
```
**Enter:** `4096` (recommended for security)

### 3. Expiration
```
Please specify how long the key should be valid.
         0 = key does not expire
      <n>  = key expires in n days
      <n>w = key expires in n weeks
      <n>m = key expires in n months
      <n>y = key expires in n years
Key is valid for? (0)
```
**Enter:** `0` (for no expiration) or `365` (for 1 year)

### 4. Confirm Expiration
```
Key does not expire at all
Is this correct? (y/N)
```
**Enter:** `y`

### 5. Real Name
```
GnuPG needs to construct a user ID to identify your key.

Real name:
```
**Enter:** `Spacebar Labs` (or your name)

### 6. Email Address
```
Email address:
```
**Enter:** Your GitHub email address (the one associated with your GitHub account)

### 7. Comment (Optional)
```
Comment:
```
**Enter:** Press Enter to skip (or add a comment like "Code Signing")

### 8. Confirm
```
You selected this USER-ID:
    "Spacebar Labs <your@email.com>"

Change (N)ame, (C)omment, (E)mail or (O)kay/(Q)uit?
```
**Enter:** `O` (for Okay)

### 9. Passphrase
```
┌─────────────────────────────────────────────────────┐
│ Enter passphrase                                    │
│                                                     │
│                                                     │
│ Passphrase: _______________________________________ │
│                                                     │
│        <OK>                              <Cancel>   │
└─────────────────────────────────────────────────────┘
```
**Enter:** A strong passphrase (you'll need this to sign releases)
- Use a mix of letters, numbers, and symbols
- Make it memorable but secure
- You'll need to enter this each time you sign releases

### 10. Confirm Passphrase
```
┌─────────────────────────────────────────────────────┐
│ Repeat passphrase                                   │
│                                                     │
│                                                     │
│ Passphrase: _______________________________________ │
│                                                     │
│        <OK>                              <Cancel>   │
└─────────────────────────────────────────────────────┘
```
**Enter:** The same passphrase again

### 11. Wait for Key Generation
GPG will generate your key. This may take a minute or two. You'll see:
```
We need to generate a lot of random bytes. It is a good idea to perform
some other action (type on the keyboard, move the mouse, utilize the
disks) during the prime generation; this gives the random number
generator a better chance to gain enough entropy.
```

Move your mouse or type to help generate randomness.

### 12. Success!
You'll see:
```
gpg: key [KEY_ID] marked as ultimately trusted
public and secret key created and signed.
```

## After Key Generation

Once your key is generated, run the setup script again:
```bash
./scripts/setup-signing.sh
```

This will:
1. Detect your new key
2. Export your public key to `docs/security/spacebar-labs-public-key.asc`
3. Provide instructions for adding it to GitHub

## Next Steps

1. **Add to GitHub:**
   - Go to: https://github.com/settings/keys
   - Click "New GPG key"
   - Copy the contents of `docs/security/spacebar-labs-public-key.asc`
   - Paste and save

2. **Set Environment Variable (Optional):**
   ```bash
   export GPG_SIGNING_KEY="your-key-id"
   ```
   Add this to your `~/.zshrc` or `~/.bashrc` to make it permanent.

## Troubleshooting

**Forgot your passphrase?**
- You'll need to generate a new key if you forget it
- Keep your passphrase secure!

**Key not showing up?**
- Run: `gpg --list-secret-keys --keyid-format LONG`
- Make sure you're using the same GPG installation

**Need to see your key ID?**
```bash
gpg --list-secret-keys --keyid-format LONG
```
Look for the line starting with `sec` - the key ID is after the `/` (e.g., `rsa4096/ABCD1234...`)

