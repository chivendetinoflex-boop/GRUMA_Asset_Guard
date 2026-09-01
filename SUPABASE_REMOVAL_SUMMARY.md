# Supabase Removal - Migration to MySQL Only

## Overview
This document summarizes the complete removal of Supabase dependencies from the GRUMA Asset Guardian application. The system now uses **MySQL as the sole database** with a **NestJS backend API** for all data operations.

## Changes Made

### 1. Removed Dependencies
- Removed `@supabase/supabase-js` from `package.json`
- All Supabase client libraries are no longer needed

### 2. Deleted Files and Folders
- Removed `src/integrations/supabase/` directory (including client, auth middleware, and type definitions)
- Removed `supabase/` configuration folder
- All Supabase-related configuration files have been deleted

### 3. Updated Frontend Code

#### Authentication Flow
- **Before**: Used Supabase Auth with JWT tokens
- **After**: Uses NestJS backend API for authentication
  - Frontend calls `POST /api/auth/login` with email/password
  - Backend issues JWT token via HTTP response
  - Token is sent in Authorization header for subsequent requests

#### Updated Files:
1. **src/start.ts**
   - Removed `attachSupabaseAuth` middleware
   - Removed Supabase function middleware

2. **src/integrations/supabase/** - DELETED
   - Removed all Supabase client files
   - Removed auth attacher and middleware

3. **src/lib/constants.ts**
   - Removed Supabase Enums import
   - Added local type definitions for: AssetStatus, AssetCondition, DepreciationMethod, MaintenanceStatus, RepairStatus, AuditResult

4. **src/routes/_authenticated/notifications.tsx**
   - Replaced Supabase client with API calls
   - `markAllRead`: Now uses `api.markNotificationsRead()`
   - `openNotification`: Now uses `api.markNotificationRead(notificationId)`

5. **src/routes/_authenticated/settings.tsx**
   - Replaced Supabase profile update with `api.updateMyProfile()`
   - Updated security description to reference backend authentication

6. **src/server/admin.users.server.ts**
   - Replaced Supabase admin API calls with backend API calls
   - `createUser()`: Now calls `POST /api/auth/register`
   - `createUserAndAssignRole()`: Now calls `POST /api/admin/users/{userId}/roles`

7. **src/services/api.ts**
   - Added `markNotificationRead(notificationId)` method
   - All database operations now route through the backend API

### 4. Updated Configuration Files

#### .env
```env
# MySQL Database Configuration
DATABASE_URL="mysql://root:password@localhost:3306/gruma_asset_guardian"

# Backend API Configuration
API_URL="http://localhost:3000/api"
```

#### package.json
- Removed `@supabase/supabase-js` dependency

### 5. Updated Scripts

#### scripts/test-asset-registration.mjs
- Replaced Supabase client with API calls
- Now authenticates via `POST /api/auth/login`
- Creates assets via `POST /api/assets`

### 6. Updated Documentation

#### README.md
- Changed Technology Stack from "Supabase, PostgreSQL" to "NestJS Backend, MySQL"
- Updated database section from "PostgreSQL/Supabase" to "MySQL"

## Backend API Integration

All data operations now go through the NestJS backend API:

### Authentication
```typescript
// Login
POST /api/auth/login
{
  email: string,
  password: string
}

// Get current user
GET /api/auth/me

// Logout
POST /api/auth/logout
```

### Notifications
```typescript
// Get all notifications
GET /api/notifications

// Mark all as read
PATCH /api/notifications/read-all

// Mark single as read
PATCH /api/notifications/{notificationId}/read
```

### Profile
```typescript
// Update current user profile
PATCH /api/me
{
  full_name?: string,
  notes?: string
}
```

### Asset Operations
```typescript
// All asset operations through existing API
GET /api/assets
POST /api/assets
PATCH /api/assets/{id}
GET /api/assets/{id}
// ... etc
```

## Environment Setup

### Required Environment Variables
```env
# MySQL Database
DATABASE_URL="mysql://[user]:[password]@[host]:[port]/[database]"

# Backend API
API_URL="http://localhost:3000/api"  # For development
# API_URL="https://your-api-domain.com/api"  # For production
```

### Development Setup
1. Ensure MySQL server is running
2. Set DATABASE_URL in .env (backend)
3. Set API_URL in .env (frontend)
4. Run: `npm run dev`
   - Frontend: `npm run dev:frontend`
   - Backend: `npm run dev:backend`

## Database Schema

The application uses the Prisma ORM with MySQL. All tables are defined in:
- `apps/api/prisma/schema.prisma`

Key entities:
- Users (authentication and authorization)
- Roles and Permissions (RBAC)
- Assets (core business object)
- Assignments, Transfers, Maintenance, Repairs
- Audit Logs
- Notifications
- Settings

## Data Flow

### Before (Supabase)
```
Frontend → Supabase Auth → Supabase PostgreSQL
```

### After (MySQL + NestJS)
```
Frontend → NestJS API → MySQL Database
```

## No Breaking Changes

All frontend API methods (`api.*`) work identically. The change is transparent to UI components:

```typescript
// Same API calls - different backend
api.assets()  // Now hits NestJS API → MySQL
api.auth.login()  // Now hits NestJS API → MySQL
```

## Lock Files

The lock files (`package-lock.json`, `bun.lock`) still contain Supabase entries but they are not downloaded unless explicitly imported. You can optionally clean them up by running:

```bash
npm clean-install  # npm
bun install --frozen-lockfile  # bun
```

## Verification

After changes, verify:
1. ✅ No Supabase imports in frontend code
2. ✅ Backend API is the sole data source
3. ✅ MySQL database is configured and running
4. ✅ All API endpoints work correctly
5. ✅ Authentication flows through backend
6. ✅ All notifications use backend API
7. ✅ All profile operations use backend API

## Migration Checklist

- [x] Remove @supabase/supabase-js dependency
- [x] Delete Supabase integration folder
- [x] Remove Supabase from start.ts
- [x] Update server functions to use backend API
- [x] Delete supabase/ folder
- [x] Remove Supabase type definitions
- [x] Update notifications page
- [x] Update settings page
- [x] Update .env configuration
- [x] Update README documentation
- [x] Update test scripts
- [x] Verify no remaining Supabase references

## Summary

✅ **Complete removal of Supabase**
✅ **MySQL is now the sole database**
✅ **All data operations through NestJS backend API**
✅ **Authentication centralized in backend**
✅ **No breaking changes to frontend code**

The application is now a true 3-tier architecture:
- **Frontend**: React + TypeScript (Vite)
- **Backend**: NestJS API
- **Database**: MySQL

All operations are API-driven with proper authentication and authorization handled by the backend.
