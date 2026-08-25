-- GRUMA Asset Guardian Database Setup Script
-- Run this script with: mysql -u root < setup-database.sql
-- Or from PowerShell: Get-Content setup-database.sql | mysql -u root

-- Drop existing database if needed (comment out if you want to preserve data)
-- DROP DATABASE IF EXISTS gruma_asset_guardian;

-- Create database
CREATE DATABASE IF NOT EXISTS gruma_asset_guardian CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Drop existing user if needed (comment out if you want to preserve the user)
-- DROP USER IF EXISTS 'gruma_app'@'localhost';

-- Create user with mysql_native_password for better compatibility
CREATE USER IF NOT EXISTS 'gruma_app'@'localhost' IDENTIFIED WITH mysql_native_password BY 'gruma_dev_password';

-- Grant all permissions on the database
GRANT ALL PRIVILEGES ON gruma_asset_guardian.* TO 'gruma_app'@'localhost';

-- Apply changes
FLUSH PRIVILEGES;

-- Select the database
USE gruma_asset_guardian;

-- Show confirmation
SELECT 'Database and user created successfully!' as status;
