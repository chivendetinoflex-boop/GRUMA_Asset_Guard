# GRUMA Asset Guardian - Database Setup Script for Windows
# This script sets up the MySQL database and user for development

# Add MySQL to PATH
$env:PATH = "C:\Program Files\MySQL\MySQL Server 26.7\bin;" + $env:PATH

# Colors for output
function Write-Success { Write-Host $args -ForegroundColor Green }
function Write-Error { Write-Host $args -ForegroundColor Red }
function Write-Info { Write-Host $args -ForegroundColor Cyan }

Write-Info "GRUMA Asset Guardian - Database Setup"
Write-Info "========================================"

# Check MySQL availability
Write-Info ""
Write-Info "Checking MySQL..."
try {
    $version = & mysql -V 2>&1
    Write-Success "[OK] MySQL found: $version"
} catch {
    Write-Error "[ERROR] MySQL not found. Please install MySQL 8.x or update the PATH in this script."
    exit 1
}

# Attempt connection with no password first
Write-Info ""
Write-Info "Attempting to connect to MySQL..."
try {
    & mysql -u root -e "SELECT 1" 2>&1 | Out-Null
    Write-Success "[OK] Connected to MySQL as root (no password)"
    $rootPassword = ""
} catch {
    Write-Info "Connection without password failed."
    Write-Info "Please enter MySQL root password (or press Enter to skip):"
    $rootPassword = Read-Host -AsSecureString
    $plainPassword = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto([System.Runtime.InteropServices.Marshal]::SecureStringToCoTaskMemUnicode($rootPassword))
    
    # Test connection with password
    try {
        & mysql -u root -p$plainPassword -e "SELECT 1" 2>&1 | Out-Null
        Write-Success "[OK] Connected to MySQL as root"
    } catch {
        Write-Error "[ERROR] Failed to connect to MySQL. Please check your root password."
        exit 1
    }
}

# Create database and user
Write-Info ""
Write-Info "Setting up database..."

$setupSQL = "CREATE DATABASE IF NOT EXISTS gruma_asset_guardian CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;" + [Environment]::NewLine + `
"CREATE USER IF NOT EXISTS 'gruma_app'@'localhost' IDENTIFIED WITH mysql_native_password BY 'gruma_dev_password';" + [Environment]::NewLine + `
"GRANT ALL PRIVILEGES ON gruma_asset_guardian.* TO 'gruma_app'@'localhost';" + [Environment]::NewLine + `
"FLUSH PRIVILEGES;"

# Save SQL to temp file
$tempFile = [System.IO.Path]::GetTempFileName() -replace '\.tmp$', '.sql'
Set-Content -Path $tempFile -Value $setupSQL -Encoding UTF8

try {
    if ($plainPassword) {
        Get-Content $tempFile | & mysql -u root -p$plainPassword 2>&1
    } else {
        Get-Content $tempFile | & mysql -u root 2>&1
    }
    Write-Success "[OK] Database and user created successfully"
} catch {
    Write-Error "[ERROR] Failed to create database: $_"
    Remove-Item $tempFile
    exit 1
}

# Cleanup
Remove-Item $tempFile -Force

# Verify connection to new database
Write-Info ""
Write-Info "Verifying new database..."
try {
    $result = & mysql -u gruma_app -pgruma_dev_password -e "USE gruma_asset_guardian; SELECT 'Connected!' AS status;" 2>&1
    Write-Success "[OK] Verified connection to gruma_asset_guardian database"
} catch {
    Write-Error "[WARNING] Could not verify connection to new database: $_"
}

Write-Success ""
Write-Success "[OK] Database setup complete!"
Write-Info ""
Write-Info "Next steps:"
Write-Info "1. cd apps\api"
Write-Info "2. npm run prisma:migrate"
Write-Info "3. npm run prisma:seed"
Write-Info "4. npm run start:dev"
