# Adding GPG Key to GitHub - Step by Step

## Quick Steps

1. **Copy your public key** (shown below)
2. **Go to GitHub Settings**: https://github.com/settings/keys
3. **Click "New GPG key"**
4. **Paste the key**
5. **Click "Add GPG key"**

## Detailed Instructions

### Step 1: Get Your Public Key

Your public key is in: `docs/security/spacebar-labs-public-key.asc`

Or copy it from the terminal output above.

### Step 2: Open GitHub Settings

1. Go to: https://github.com/settings/keys
2. Or navigate: GitHub → Your Profile → Settings → SSH and GPG keys

### Step 3: Add GPG Key

1. Scroll down to the **"GPG keys"** section
2. Click the green **"New GPG key"** button
3. You'll see a text area labeled "Key"
4. Paste your entire public key (starts with `-----BEGIN PGP PUBLIC KEY BLOCK-----`)
5. Click **"Add GPG key"**

### Step 4: Verify

You should see:
- ✅ Your key listed in the GPG keys section
- ✅ Key ID: `5A47478BE43D0EA4`
- ✅ Name: "Spacebar Labs"

## What This Enables

After adding the key to GitHub:

✅ **Git Commit Signing**: Your commits will show "Verified" badge
✅ **Release Signing**: Still works (but key in repo is enough)
✅ **Discoverability**: Users can find your key on your GitHub profile

## Troubleshooting

**"Key is invalid" error?**
- Make sure you copied the ENTIRE key (including BEGIN and END lines)
- No extra spaces or line breaks
- Copy from the `.asc` file directly

**Key already exists?**
- You might have added it before
- Check if it's already in your GPG keys list

**Can't find the button?**
- Make sure you're logged into GitHub
- Go directly to: https://github.com/settings/keys

