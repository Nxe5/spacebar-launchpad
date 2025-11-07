#!/bin/bash

# Script to build the frontend and upload it with the firmware
# Includes clean, erase, upload, and uploadfs steps

# Echo commands and exit on error
set -e

# Current directory
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
cd "$SCRIPT_DIR"

# Ask for full clean/erase or quick update
echo "🔄 Choose build mode:"
echo "1) Quick update (build and upload only)"
echo "2) Full rebuild (clean, erase flash, build, upload)"
read -p "Enter choice [1-2]: " build_mode

echo "🔨 Building frontend..."
cd Modular_Macropad_Front_End_v2
npm run build

echo "📂 Copying frontend build files to firmware data directory..."
# Make sure the destination directory exists
mkdir -p ../Modular_Macropad_Firmware/data/web
# Clear existing content in the web directory
echo "🧹 Clearing existing web files..."
rm -rf ../Modular_Macropad_Firmware/data/web/*
# Copy all build files to the firmware web directory EXCEPT mock data
echo "📝 Copying files excluding mock data..."
cp -r build/* ../Modular_Macropad_Firmware/data/web/
# Remove any mock data that may have been copied
echo "🧹 Removing mock data from firmware..."
rm -rf ../Modular_Macropad_Firmware/data/web/mock_data

echo "📦 Working with firmware..."
cd ../Modular_Macropad_Firmware

if [ "$build_mode" = "2" ]; then
    # Full rebuild process
    echo "🧹 Cleaning previous build..."
    pio run -t clean

    echo "💥 Erasing flash..."
    pio run -t erase
    
    echo "⏳ Waiting for device to reconnect..."
    sleep 3
fi

# Build and upload the firmware
echo "📤 Building and uploading firmware..."
pio run -t upload

# The ESP might need a moment to restart after firmware upload
echo "⏳ Waiting for device to be ready..."
sleep 2

# Upload the SPIFFS data (which now includes the latest frontend build)
echo "📤 Uploading web files and config..."
pio run -t uploadfs

echo "✅ Done! The firmware and web interface have been uploaded to the device." 