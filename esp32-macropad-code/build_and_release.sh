#!/bin/bash

# Exit on error
set -e

# Colors for output
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Print functions
log() { echo -e "${GREEN}[INFO]${NC} $1"; }
warn() { echo -e "${YELLOW}[WARN]${NC} $1"; }
error() { echo -e "${RED}[ERROR]${NC} $1"; }
prompt() { echo -e "${BLUE}[PROMPT]${NC} $1"; }

# Get the current version from platformio.ini
get_version() {
    grep '^version = ' Modular_Macropad_Firmware/platformio.ini | cut -d'"' -f2
}

# Update version in platformio.ini
update_version() {
    local new_version="$1"
    sed -i '' "s/^version = \".*\"/version = \"$new_version\"/" Modular_Macropad_Firmware/platformio.ini
    log "Version updated to $new_version"
}

# Main build and release function
build_firmware() {
    local version="$1"
    local channel="$2"
    local notes="$3"
    local build_frontend="$4"
    
    # Build frontend if requested
    if [ "$build_frontend" = "yes" ]; then
        log "Building frontend..."
        cd Modular_Macropad_Front_End_v2
        npm run build
        mkdir -p ../Modular_Macropad_Firmware/data/web
        rm -rf ../Modular_Macropad_Firmware/data/web/*
        cp -r build/* ../Modular_Macropad_Firmware/data/web/
        cd ..
    fi
    
    # Build firmware
    log "Building firmware..."
    cd Modular_Macropad_Firmware
    
    # Create the tag name
    local tag="v$version"
    
    # Check if version exists on GitHub
    if gh release view "$tag" >/dev/null 2>&1; then
        warn "Version $tag already exists on GitHub."
        prompt "Do you want to delete the existing release and create a new one? [y/N]"
        read recreate_choice
        if [[ "$recreate_choice" =~ ^[Yy]$ ]]; then
            log "Deleting existing release and tag..."
            gh release delete "$tag" --yes
            git tag -d "$tag" || true
            git push --delete origin "$tag" || true
        else
            cd ..
            warn "Release creation skipped."
            return
        fi
    fi
    
    # Build the firmware
    log "Cleaning previous build..."
    pio run -t clean
    
    log "Building ESP32 firmware..."
    pio run -e esp32-s3-mini-n4r2
    
    # Verify build succeeded
    if [ ! -f ".pio/build/esp32-s3-mini-n4r2/firmware.bin" ]; then
        error "Firmware binary not found after build"
        cd ..
        return 1
    fi
    
    # Create release directory and copy firmware
    mkdir -p release
    cp .pio/build/esp32-s3-mini-n4r2/firmware.bin "release/ModularMacropad-$version.bin"
    log "Firmware binary created: ModularMacropad-$version.bin"
    
    # Commit changes if there are any
    if git status --porcelain | grep -q .; then
        log "Committing changes..."
        git add -A
        git commit -m "Build: prepare for release $version"
    fi
    
    # Create and push Git tag
    log "Creating and pushing Git tag: $tag"
    # Check if tag exists locally and remove it if it does
    if git tag -l | grep -q "^$tag$"; then
        log "Tag $tag exists locally, removing it first..."
        git tag -d "$tag"
    fi
    git tag -a "$tag" -m "Release $version"
    git push origin "$tag"
    
    # Create release notes
    local release_title="MM Firmware v$version"
    local release_notes="Firmware release for Modular Macropad (ESP32-S3-MINI-N4R2)"
    
    if [ -n "$channel" ]; then
        release_title="$release_title ($channel)"
    fi
    
    if [ -n "$notes" ]; then
        # Replace previous release notes with user's notes, keeping only the device info
        release_notes="Firmware release for Modular Macropad (ESP32-S3-MINI-N4R2)

$notes"
    fi
    
    # Create GitHub release
    log "Creating GitHub release: $tag"
    
    # Fix release notes format for GitHub (convert \n to actual newlines)
    release_notes_formatted=$(echo -e "$release_notes")
    
    if ! gh release create "$tag" \
        --title "$release_title" \
        --notes "$release_notes_formatted" \
        "release/ModularMacropad-$version.bin#Firmware Binary"; then
        error "Failed to create GitHub release. Please check your GitHub access and try again."
        cd ..
        return 1
    fi
    
    # Verify the release was created successfully
    if gh release view "$tag" >/dev/null 2>&1; then
        log "Firmware release v$version created successfully!"
    else
        error "GitHub release appears to have failed verification. Please check GitHub manually."
    fi
    cd ..
}

# Simple interactive script
main() {
    # Check for command line arguments
    if [ "$1" = "-v" ] || [ "$1" = "--version" ]; then
        echo "Current version: $(get_version)"
        exit 0
    elif [ "$1" = "-h" ] || [ "$1" = "--help" ]; then
        echo "Usage: $0 [-v|--version] [-h|--help]"
        echo "Run without arguments for interactive mode"
        exit 0
    fi
    
    # Check dependencies
    log "Checking dependencies..."
    if ! command -v pio &> /dev/null; then error "PlatformIO not found"; exit 1; fi
    if ! command -v gh &> /dev/null; then error "GitHub CLI not found"; exit 1; fi
    if ! command -v node &> /dev/null; then error "Node.js not found"; exit 1; fi
    
    # Get current version
    local current_version=$(get_version)
    log "Current version: $current_version"
    
    # Version selection
    echo
    prompt "Select version increment type:"
    echo "1) Major version (stable) - for breaking changes (1.0.0 → 2.0.0)"
    echo "2) Minor version (beta) - for new features (1.0.0 → 1.1.0)"
    echo "3) Patch version (dev) - for bug fixes (1.0.0 → 1.0.1)"
    echo "4) No change - keep current version"
    printf "${BLUE}Select [1-4]:${NC} "
    read choice
    
    # Process version choice
    local new_version="$current_version"
    local channel=""
    
    if [ "$choice" -ge 1 ] && [ "$choice" -le 3 ]; then
        # Split version
        IFS='.' read -r major minor patch <<< "$current_version"
        
        # Update version
        if [ "$choice" = "1" ]; then
            new_version="$((major + 1)).0.0"
            channel="stable"
        elif [ "$choice" = "2" ]; then
            new_version="$major.$((minor + 1)).0"
            channel="beta"
        elif [ "$choice" = "3" ]; then
            new_version="$major.$minor.$((patch + 1))"
            channel="dev"
        fi
        
        # Update the version in the file
        update_version "$new_version"
    fi
    
    # Frontend build option
    echo
    prompt "Build frontend? [Y/n]"
    read frontend_choice
    local build_frontend="yes"
    if [[ "$frontend_choice" =~ ^[Nn]$ ]]; then
        build_frontend="no"
    fi
    
    # Release notes
    echo
    prompt "Enter release notes (optional, type 'END' when finished):"
    local notes=""
    local line=""
    while true; do
        read line
        if [ "$line" = "END" ]; then
            break
        fi
        if [ -n "$notes" ]; then
            notes="$notes
"
        fi
        notes="$notes$line"
    done
    
    # Confirm settings
    echo
    log "Ready to build with these settings:"
    echo "- Version: $new_version"
    if [ -n "$channel" ]; then echo "- Channel: $channel"; fi
    echo "- Build frontend: $build_frontend"
    echo "- Custom notes: $([ -n "$notes" ] && echo "yes" || echo "no")"
    echo
    
    prompt "Proceed? [Y/n]"
    read confirm
    if [[ "$confirm" =~ ^[Nn]$ ]]; then
        warn "Operation cancelled"
        exit 0
    fi
    
    # Build and release
    build_firmware "$new_version" "$channel" "$notes" "$build_frontend"
    log "Process completed"
}

# Run the script
main "$@" 