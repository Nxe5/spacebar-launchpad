#!/bin/bash

# Script to build a minimal version of the frontend and firmware without mock data
# This script is optimized for production use on the device

# Echo commands and exit on error
set -e

# Current directory
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
cd "$SCRIPT_DIR"

echo "Building minimal firmware without mock data..."

# Set paths
FRONTEND_DIR="Modular_Macropad_Front_End_v2"
FIRMWARE_DIR="Modular_Macropad_Firmware"
DATA_DIR="$FIRMWARE_DIR/data/web"

# Step 1: Build the frontend with mock data disabled
echo "Step 1: Building optimized frontend..."
cd $FRONTEND_DIR
export VITE_DISABLE_MOCK_DATA=true
npm run build
cd ..

# Step 2: Prepare firmware data directory
echo "Step 2: Preparing firmware data directory..."
rm -rf $DATA_DIR
mkdir -p $DATA_DIR

# Step 3: Copy built files to firmware data directory
echo "Step 3: Copying optimized frontend files to firmware..."
cp -r $FRONTEND_DIR/build/* $DATA_DIR/

# Step 4: Remove any mock data to keep the build minimal
echo "Step 4: Ensuring no mock data is included..."
rm -rf $DATA_DIR/mock_data || true
find $DATA_DIR -name "*mock*" -delete || true

# Step 5: Build the firmware
echo "Step 5: Building firmware..."
cd $FIRMWARE_DIR
pio run -t clean
pio run
cd ..

# Report firmware size
echo "Firmware built successfully."
echo "Firmware size info:"
cat $FIRMWARE_DIR/.pio/build/esp32dev/firmware.elf.size || echo "Size info not available"

echo "To flash the firmware, run:"
echo "cd $FIRMWARE_DIR && pio run --target upload"
echo "To upload web files, run:"
echo "cd $FIRMWARE_DIR && pio run --target uploadfs"

echo "Done!" 