# MySQL Setup Guide for GRUMA Asset Guardian

This guide walks you through setting up MySQL 8.x locally for development on Windows with VS Code.

## Prerequisites

- **MySQL 8.x** installed and running
- MySQL command-line tools available in your PATH
- Administrator access to create databases and users

## Installation Steps

### 1. Verify MySQL is Installed and Running

```powershell
# Check MySQL version
mysql --version

# Check if MySQL service is running (Windows)
Get-Service MySQL*

# If not running, start the MySQL service
Start-Service MySQL80  # or MySQL57, MySQL80, etc. depending on your version
```

### 2. Create Database and User

Choose one of the following options:

#### Option A: Using the Provided Setup Script (Recommended)

```powershell
cd c:\Users\chive\Downloads\gruma-asset-guardian-main\gruma-asset-guardian-main

# Run the SQL setup script (you'll be prompted for MySQL root password)
Get-Content setup-database.sql | mysql -u root -p

# Or if you prefer inline password (not recommended):
# mysql -u root -p<password> < setup-database.sql
```

#### Option B: Manual Setup via MySQL CLI

```powershell
# Connect to MySQL as root
mysql -u root -p

# Then in the MySQL prompt, run these commands:
CREATE DATABASE IF NOT EXISTS gruma_asset_guardian CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS 'gruma_app'@'localhost' IDENTIFIED WITH mysql_native_password BY 'gruma_dev_password';
GRANT ALL PRIVILEGES ON gruma_asset_guardian.* TO 'gruma_app'@'localhost';
FLUSH PRIVILEGES;
EXIT;
```

### 3. Verify Database Creation

```powershell
# Verify the database was created
mysql -u gruma_app -pgruma_dev_password -e "USE gruma_asset_guardian; SHOW TABLES;"

# Expected output: (empty for now, tables will be created by Prisma migrations)
```

## Backend Setup

### 4. Install Backend Dependencies

```powershell
cd apps\api
npm install
```

### 5. Configure Environment Variables

The `.env` file is already configured for local MySQL development:
- `DATABASE_URL=mysql://gruma_app:gruma_dev_password@localhost:3306/gruma_asset_guardian`
- `JWT_SECRET` is set for development

If you used a different password in step 2, update the `DATABASE_URL` in `.env`.

### 6. Generate Prisma Client

```powershell
npm run prisma:generate
```

### 7. Run Prisma Migrations

This creates all the database tables from the Prisma schema:

```powershell
npm run prisma:migrate
```

When prompted, you can name the migration (e.g., "initial_schema").

### 8. Seed Database (Development Data)

This creates roles, users, departments, locations, assets, and test data:

```powershell
npm run prisma:seed
```

You should see output like:
```
🌱 Seeding database...
✅ Asset tag sequence
✅ Roles
✅ Permissions
✅ Departments
✅ Locations
✅ Asset Categories
✅ Vendors
✅ Organization Settings
✅ Notification Settings
✅ Created user admin@gruma.local with role system_admin
✅ Created user ict@gruma.local with role ict_admin
...
```

## Verify Setup

### Test Database Connection

```powershell
cd apps\api
npm run start:dev
```

You should see:
```
[Nest] PORT 3001 - 09/01/2024, 10:30:00 AM     LOG [NestFactory] Starting Nest application...
```

### Test Authentication

In another terminal:
```powershell
# Test login with curl
curl -X POST http://localhost:3001/api/auth/login `
  -H "Content-Type: application/json" `
  -d '{"email":"admin@gruma.local","password":"GrumaAdmin123!"}'
```

Expected response:
```json
{
  "identity": {
    "user": {"id":"...","email":"admin@gruma.local"},
    "profile": {...},
    "roles": ["system_admin"]
  },
  "accessToken": "...",
  "refreshToken": "..."
}
```

## Development User Credentials

After seeding, the following test users are available:

| Email | Password | Role |
|-------|----------|------|
| admin@gruma.local | GrumaAdmin123! | System Administrator |
| ict@gruma.local | GrumaICT123! | ICT Administrator |
| finance@gruma.local | GrumaFin123! | Finance Officer |
| manager@gruma.local | GrumaMgr123! | Department Manager |
| employee@gruma.local | GrumaEmp123! | Employee |
| auditor@gruma.local | GrumaAud123! | Auditor |

## Troubleshooting

### "Unknown authentication plugin `sha256_password`"
This error occurs when MySQL is using the sha256_password plugin. The setup script uses `mysql_native_password` for compatibility.

Solution:
1. Delete the user: `DROP USER 'gruma_app'@'localhost';`
2. Recreate with the setup script: `Get-Content setup-database.sql | mysql -u root -p`

### "Access denied for user 'gruma_app'@'localhost'"
Check that:
1. The password matches in both `.env` and the database
2. The user exists: `mysql -u root -p -e "SELECT User, Host FROM mysql.user WHERE User='gruma_app';"`

### "Can't connect to MySQL server on 'localhost'"
Check that:
1. MySQL service is running: `Get-Service MySQL*`
2. MySQL port (3306) is accessible
3. Start the service if needed: `Start-Service MySQL80`

## Resetting the Database

To completely reset and start over:

```powershell
cd apps\api

# Delete all migrations (if you want to start fresh)
Remove-Item -Recurse -Force prisma\migrations\*

# Drop and recreate the database
mysql -u root -p -e "DROP DATABASE gruma_asset_guardian;"
Get-Content .\setup-database.sql | mysql -u root -p

# Run migrations again
npm run prisma:migrate

# Seed the database
npm run prisma:seed
```

## Next Steps

1. Start the frontend: `npm run dev` (from root directory)
2. Start the backend: `npm run start:dev` (from `apps/api` directory)
3. Open http://localhost:5173 in your browser
4. Login with any of the development user credentials above

### 5. Start the Backend Server
```powershell
npm run start:dev
```

## Troubleshooting

### "Authentication failed" error
- Verify MySQL is running: `Get-Service MySQL*` (Windows)
- Check credentials in `.env` file in `apps/api/`
- Ensure database and user were created correctly

### "Access denied for user 'root'@'localhost'"
- MySQL is running but root password is needed
- Try: `mysql -u root -p` and enter your root password
- Or modify setup script with your root password

### "mysql: command not found"
- MySQL CLI tools not in PATH
- Add MySQL bin directory to PATH or use full path: `"C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql"`

## Database Details
- **Database Name**: gruma_asset_guardian
- **Username**: gruma_app
- **Password**: gruma_password
- **Host**: localhost
- **Port**: 3306
- **Connection String**: `mysql://gruma_app:gruma_password@localhost:3306/gruma_asset_guardian`
