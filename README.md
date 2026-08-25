# GRUMA Asset Guardian

Based on the logo you shared, the primary brand colors are:

Deep Blue (#005B9A approximately)

Emerald/Teal Green (#008A7A approximately)

White

Light Gray for backgrounds

These colors work well for a corporate enterprise application, especially for a company involved in risk management and insurance.

Below is a prompt that you can paste directly into Lovable.

Build an Enterprise Asset Register Management System for GRUMA

You are a Senior Software Architect, Product Designer, and UI/UX Expert.

Design and develop a modern, enterprise-grade Asset Register Management System for GLOBAL Risk Underwriting Managers (Private) Limited (GRUMA).

The application must be production-ready and designed using modern software engineering principles, enterprise architecture, and UI/UX best practices.

The goal is to replace spreadsheet-based asset management with a centralized digital system that tracks all company assets throughout their lifecycle.

Technology Stack

Use the latest stable technologies:

React

TypeScript

Vite

Tailwind CSS

shadcn/ui

React Router

TanStack Query

React Hook Form

Zod Validation

Supabase

PostgreSQL

Use reusable components and clean architecture.

Branding

Use the GRUMA corporate branding.

Primary Color

Deep Blue (#005B9A)

Secondary Color

Emerald Green (#008A7A)

Accent

Soft Cyan

Background

White

Light Grey

Text

Dark Slate

Design style should feel similar to:

Microsoft 365 Admin

Stripe Dashboard

Notion

Atlassian

Linear

Use:

Rounded cards

Elegant spacing

Minimalistic layout

Soft shadows

Beautiful typography

Smooth animations

Glassmorphism where appropriate

Modern iconography

Responsive layouts

System Objective

The application must manage the complete lifecycle of company assets including:

Procurement

Allocation

Movement

Maintenance

Auditing

Transfers

Repairs

Disposal

Reporting

Authentication

Implement secure authentication.

Roles:

System Administrator

ICT Administrator

Finance Officer

Department Manager

Employee

Auditor

Each role must have role-based permissions.

## Admin Login Credentials

### Primary System Administrator
- **Email:** superuser@gruma.co.zw
- **Password:** GrumaAdmin123!

### Additional System Administrator
- **Email:** chivendeprayer963@gmail.com
- **Password:** Password4AssetAdmin

### Other Test Accounts
- **admin@gruma.local** / GrumaAdmin123! (System Administrator Alias)
- **ict@gruma.local** / GrumaICT123! (ICT Administrator)
- **finance@gruma.local** / GrumaFin123! (Finance Officer)
- **manager@gruma.local** / GrumaMgr123! (Department Manager)
- **employee@gruma.local** / GrumaEmp123! (Employee)
- **auditor@gruma.local** / GrumaAud123! (Internal Auditor)

The first registered account becomes the System Administrator.

Dashboard

Create a beautiful dashboard displaying:

Total Assets

Assets by Category

Assets by Department

Assets by Location

Assets Assigned

Assets Available

Assets Under Repair

Disposed Assets

Assets Due for Maintenance

Recent Activity

Display attractive KPI cards.

Include interactive charts.

Asset Categories

Support unlimited categories including:

Computers

Laptops

Printers

Furniture

Networking Equipment

Servers

Monitors

Mobile Phones

Vehicles

Office Equipment

Security Equipment

Other Assets

Administrators can create additional categories.

Asset Registration

Provide a professional asset registration form.

Fields:

Asset Tag (Auto Generated)

Barcode / QR Code

Asset Name

Category

Brand

Model

Serial Number

Manufacturer

Purchase Date

Purchase Cost

Supplier

Warranty Expiry

Department

Office Location

Current Custodian

Condition

Status

Useful Life

Depreciation Method

Photo Upload

Invoice Upload

Notes

Asset Status

Support:

Available

Assigned

In Maintenance

Under Repair

Lost

Disposed

Written Off

Retired

Asset Assignment

Allow administrators to assign assets to employees.

Capture:

Employee

Department

Date Assigned

Expected Return Date

Approval

Digital Signature (Future Ready)

Assignment Notes

Maintain complete assignment history.

Asset Transfers

Allow movement between:

Employees

Departments

Branches

Office Locations

Every transfer should be logged automatically.

Maintenance Module

Track maintenance schedules.

Fields:

Maintenance Type

Vendor

Cost

Date

Next Maintenance

Technician

Status

Notes

Generate reminders before maintenance is due.

Repair Module

Track repairs.

Record:

Fault Description

Reported Date

Repair Company

Repair Cost

Completion Date

Status

Remarks

Asset Audits

Support physical asset verification.

Users should confirm:

Found

Missing

Damaged

Wrong Location

Generate audit reports.

QR Code Support

Generate a QR Code automatically for every asset.

Future users should be able to scan the QR code to open the asset record instantly.

Search

Provide enterprise-level search.

Search by:

Asset Tag

Employee

Department

Serial Number

Category

Location

Status

Supplier

Purchase Date

Reports

Generate professional reports.

Examples:

Asset Register

Assets by Department

Assets by Employee

Assets by Category

Maintenance Costs

Repair Costs

Disposed Assets

Asset Movements

Asset Audit Report

Depreciation Report

Export:

PDF

Excel

CSV

Notifications

Notify users when:

Warranty is expiring

Maintenance is due

Asset is overdue

Repair completed

Transfer completed

Audit scheduled

Use in-app notifications.

Design so Email can be added later.

Audit Log

Record every activity.

Fields:

Date

Time

User

Action

Asset

Old Value

New Value

IP Address

Audit logs cannot be modified.

Administration

Administrators manage:

Users

Departments

Office Locations

Asset Categories

Suppliers

System Settings

Permissions

Database

Generate the complete PostgreSQL/Supabase database.

Include:

Users

Roles

Departments

Employees

Suppliers

Assets

Categories

Maintenance

Repairs

Assignments

Transfers

Notifications

Audit Logs

Settings

Indexes

Relationships

Constraints

Row Level Security

Seed Data

UI Requirements

Use modern enterprise design.

Features:

Responsive Data Tables

Advanced Filters

Bulk Actions

Quick Search

Dark Mode

Command Palette

Keyboard Shortcuts

Animated Charts

Loading Skeletons

Toast Notifications

Beautiful Empty States

Breadcrumb Navigation

Professional Side Navigation

Collapsible Sidebar

Profile Menu

Settings Page

Activity Timeline

Dashboard Widgets

Performance

Optimize for:

100,000+ assets

Thousands of users

Fast search

Lazy loading

Pagination

Caching

Optimized database queries

Scalable architecture

Folder Structure

Use enterprise architecture.

Separate:

Components

Pages

Layouts

Hooks

Services

Contexts

Utilities

Types

Database

API

Reusable UI

Deliverables

Generate a complete production-ready application including:

Modern responsive UI

Authentication

Role-based permissions

Dashboard

Asset Register

CRUD operations

QR Code generation

Reports

Notifications

Audit logs

Database integration

Seed data

Professional folder structure

Well-documented code

Clean reusable components

The final application should look like enterprise software used by multinational organizations such as Microsoft, Deloitte, PwC, or IBM, while reflecting the GRUMA corporate identity through the consistent use of deep blue, emerald green, clean typography, and a modern professional user experience.

One enhancement I'd recommend

Since GRUMA is a risk underwriting company, I'd add document management to each asset. Each asset record should have a dedicated Documents section where you can upload and manage:

Purchase invoices

Warranty certificates

User manuals

Service contracts

Maintenance reports

Insurance schedules

Photographs

Disposal certificates

This transforms the application from a simple asset register into a complete Enterprise Asset Management (EAM) solution, making it much more valuable for finance, ICT, internal audit, and compliance teams.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/2c4517ab-4f46-43f5-8cda-cb3ef229fe98).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
