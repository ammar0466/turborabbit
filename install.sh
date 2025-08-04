#!/bin/bash

# TurboRabbit Installation Script
# This script sets up the TurboRabbit app with all dependencies

echo "🐰 TurboRabbit Installation Script"
echo "=================================="

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 16+ first."
    echo "Visit: https://nodejs.org/"
    exit 1
fi

# Check Node.js version
NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 16 ]; then
    echo "❌ Node.js version 16+ is required. Current version: $(node -v)"
    exit 1
fi

echo "✅ Node.js $(node -v) detected"

# Check if FFmpeg is installed
if ! command -v ffmpeg &> /dev/null; then
    echo "⚠️  FFmpeg is not installed. Installing FFmpeg..."
    
    # Detect OS and install FFmpeg
    if [[ "$OSTYPE" == "linux-gnu"* ]]; then
        # Linux
        if command -v apt-get &> /dev/null; then
            sudo apt-get update
            sudo apt-get install -y ffmpeg
        elif command -v yum &> /dev/null; then
            sudo yum install -y ffmpeg
        elif command -v pacman &> /dev/null; then
            sudo pacman -S ffmpeg
        else
            echo "❌ Could not install FFmpeg automatically. Please install it manually."
            exit 1
        fi
    elif [[ "$OSTYPE" == "darwin"* ]]; then
        # macOS
        if command -v brew &> /dev/null; then
            brew install ffmpeg
        else
            echo "❌ Homebrew not found. Please install FFmpeg manually or install Homebrew first."
            exit 1
        fi
    else
        echo "❌ Unsupported OS. Please install FFmpeg manually."
        exit 1
    fi
fi

echo "✅ FFmpeg $(ffmpeg -version | head -n1 | cut -d' ' -f3) detected"

# Install Node.js dependencies
echo "📦 Installing Node.js dependencies..."
npm install

if [ $? -ne 0 ]; then
    echo "❌ Failed to install dependencies"
    exit 1
fi

echo "✅ Dependencies installed successfully"

# Create necessary directories
echo "📁 Creating directories..."
mkdir -p data downloads segments temp

# Set permissions
chmod 755 data downloads segments temp

echo "✅ Directories created"

# Create a simple systemd service file (Linux only)
if [[ "$OSTYPE" == "linux-gnu"* ]]; then
    echo "🔧 Creating systemd service file..."
    
    SERVICE_FILE="/etc/systemd/system/turborabbit.service"
    CURRENT_DIR=$(pwd)
    
    sudo tee $SERVICE_FILE > /dev/null <<EOF
[Unit]
Description=TurboRabbit - TikTok to WhatsApp Status Bot
After=network.target

[Service]
Type=simple
User=$USER
WorkingDirectory=$CURRENT_DIR
ExecStart=/usr/bin/node $CURRENT_DIR/src/index.js
Restart=always
RestartSec=10
Environment=NODE_ENV=production

[Install]
WantedBy=multi-user.target
EOF

    sudo systemctl daemon-reload
    echo "✅ Systemd service created. Use 'sudo systemctl start turborabbit' to start as service"
fi

# Create desktop shortcut (Linux with GUI)
if [[ "$OSTYPE" == "linux-gnu"* ]] && [ -n "$DISPLAY" ]; then
    DESKTOP_FILE="$HOME/Desktop/TurboRabbit.desktop"
    
    cat > "$DESKTOP_FILE" <<EOF
[Desktop Entry]
Version=1.0
Type=Application
Name=TurboRabbit
Comment=TikTok to WhatsApp Status Bot
Exec=gnome-terminal -- node $(pwd)/cli.js
Icon=$(pwd)/assets/icon.png
Terminal=true
Categories=Utility;
EOF
    
    chmod +x "$DESKTOP_FILE"
    echo "✅ Desktop shortcut created"
fi

echo ""
echo "🎉 TurboRabbit installation completed successfully!"
echo ""
echo "📋 Next steps:"
echo "1. Configure your keywords in config.json"
echo "2. Run 'npm start' to start the app"
echo "3. Or run 'node cli.js' for interactive mode"
echo ""
echo "📖 For more information, see README.md"
echo ""
echo "⚠️  Important Notes:"
echo "- This app uses WhatsApp's share intent (no API violations)"
echo "- User confirmation is required for each WhatsApp post"
echo "- Respect TikTok's rate limits and terms of service"
echo "- Use responsibly and ethically"
echo ""
echo "🐰 Happy TurboRabbiting!"