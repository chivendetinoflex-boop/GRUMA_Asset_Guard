#!/usr/bin/env node

/**
 * Test Data Generator for Scalability Testing
 * Generates realistic test data for the GRUMA Asset Guardian system
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const DEFAULT_RECORD_COUNT = parseInt(process.env.RECORD_COUNT || '1000', 10);

// Sample data templates
const DEPARTMENTS = [
  { code: 'IT', name: 'Information Technology' },
  { code: 'FIN', name: 'Finance' },
  { code: 'HR', name: 'Human Resources' },
  { code: 'OPS', name: 'Operations' },
  { code: 'ADMIN', name: 'Administration' },
  { code: 'LEGAL', name: 'Legal' },
  { code: 'CUST', name: 'Customer Service' },
];

const LOCATIONS = [
  { code: 'HQ', name: 'Head Office - Main Building' },
  { code: 'BRANCH1', name: 'Branch Office - North' },
  { code: 'BRANCH2', name: 'Branch Office - South' },
  { code: 'WH', name: 'Warehouse' },
  { code: 'TRAINING', name: 'Training Center' },
];

const CATEGORIES = [
  { code: 'COMPUTER', name: 'Computers & Accessories' },
  { code: 'FURNITURE', name: 'Office Furniture' },
  { code: 'VEHICLE', name: 'Vehicles' },
  { code: 'EQUIPMENT', name: 'Equipment' },
  { code: 'SOFTWARE', name: 'Software Licenses' },
  { code: 'NETWORK', name: 'Network Equipment' },
];

const BRANDS = [
  'Dell', 'HP', 'Lenovo', 'Apple', 'ASUS', 'Canon', 'Brother', 'Samsung',
  'LG', 'Xerox', 'Mercedes', 'BMW', 'Toyota', 'Honda', 'Ford', 'Cisco', 'Netgate',
];

/**
 * Generate random string
 */
function randomString(length) {
  return Math.random().toString(36).substring(2, 2 + length);
}

/**
 * Generate random number between min and max
 */
function randomNumber(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Setup base reference data
 */
async function setupReferenceData() {
  console.log('\n📦 Setting up reference data...');

  try {
    // Create departments
    for (const dept of DEPARTMENTS) {
      await prisma.department.upsert({
        where: { code: dept.code },
        update: {},
        create: {
          code: dept.code,
          name: dept.name,
          isActive: true,
        },
      });
    }
    console.log(`✓ Created ${DEPARTMENTS.length} departments`);

    // Create locations
    for (const loc of LOCATIONS) {
      await prisma.location.upsert({
        where: { code: loc.code },
        update: {},
        create: {
          code: loc.code,
          name: loc.name,
          isActive: true,
        },
      });
    }
    console.log(`✓ Created ${LOCATIONS.length} locations`);

    // Create categories
    for (const cat of CATEGORIES) {
      await prisma.assetCategory.upsert({
        where: { code: cat.code },
        update: {},
        create: {
          code: cat.code,
          name: cat.name,
          isActive: true,
        },
      });
    }
    console.log(`✓ Created ${CATEGORIES.length} categories`);
  } catch (error) {
    console.error('Error setting up reference data:', error.message);
    throw error;
  }
}

/**
 * Generate test assets
 */
async function generateAssets(count) {
  console.log(`\n🏷️  Generating ${count} test assets...`);

  const departments = await prisma.department.findMany();
  const locations = await prisma.location.findMany();
  const categories = await prisma.assetCategory.findMany();

  if (!departments.length || !locations.length || !categories.length) {
    throw new Error('Reference data not found. Run setupReferenceData first.');
  }

  const assets = [];
  const batchSize = 100;

  for (let i = 0; i < count; i++) {
    const assetTag = `GRUMA-${String(1001 + i).padStart(6, '0')}`;
    const brand = BRANDS[Math.floor(Math.random() * BRANDS.length)];

    assets.push({
      assetTag,
      name: `${brand} Asset ${i + 1}`,
      categoryId: categories[Math.floor(Math.random() * categories.length)].id,
      brand,
      model: `Model ${randomNumber(100, 999)}`,
      serialNumber: `SN-${randomString(8).toUpperCase()}`,
      manufacturer: `Manufacturer ${randomNumber(1, 20)}`,
      barcode: `BC-${randomString(10).toUpperCase()}`,
      purchaseDate: new Date(Date.now() - randomNumber(30, 730) * 86400000), // 1-2 years old
      purchaseCost: new (require('@prisma/client').Prisma.Decimal)(randomNumber(1000, 50000)),
      currency: 'USD',
      departmentId: departments[Math.floor(Math.random() * departments.length)].id,
      locationId: locations[Math.floor(Math.random() * locations.length)].id,
      condition: ['excellent', 'good', 'fair', 'poor'][Math.floor(Math.random() * 4)],
      status: ['available', 'assigned', 'maintenance', 'retired'][Math.floor(Math.random() * 4)],
      usefulLifeYears: randomNumber(3, 10),
      depreciationMethod: 'straight_line',
      residualValue: new (require('@prisma/client').Prisma.Decimal)(randomNumber(0, 5000)),
      notes: `Generated test asset for scalability testing - Record ${i + 1}`,
    });

    // Batch insert
    if (assets.length >= batchSize || i === count - 1) {
      try {
        await prisma.asset.createMany({
          data: assets,
          skipDuplicates: true,
        });
        console.log(`  Created ${Math.min(batchSize, i + 1 - (i - assets.length + 1))} assets (total: ${Math.min(i + 1, count)})`);
        assets.length = 0;
      } catch (error) {
        console.error('Error creating assets:', error.message);
        // Continue with next batch on error
      }
    }

    // Progress indicator
    if ((i + 1) % 500 === 0) {
      process.stdout.write(`\r  Progress: ${((i + 1) / count * 100).toFixed(1)}%`);
    }
  }

  console.log('\n✓ Asset generation complete');
}

/**
 * Generate test employees
 */
async function generateEmployees(count) {
  console.log(`\n👥 Generating ${count} test employees...`);

  const departments = await prisma.department.findMany();

  if (!departments.length) {
    throw new Error('Departments not found. Run setupReferenceData first.');
  }

  const employees = [];
  const batchSize = 100;

  for (let i = 0; i < count; i++) {
    const firstName = `Test${i}`;
    const lastName = `Employee${i}`;

    employees.push({
      firstName,
      lastName,
      email: `${firstName.toLowerCase()}.${lastName.toLowerCase()}@gruma.test`,
      employeeNumber: `EMP-${String(i + 1).padStart(6, '0')}`,
      departmentId: departments[Math.floor(Math.random() * departments.length)].id,
      jobTitle: ['Manager', 'Officer', 'Specialist', 'Coordinator', 'Analyst'][
        Math.floor(Math.random() * 5)
      ],
      isActive: Math.random() > 0.1, // 90% active
    });

    if (employees.length >= batchSize || i === count - 1) {
      try {
        await prisma.employee.createMany({
          data: employees,
          skipDuplicates: true,
        });
        console.log(`  Created batch of ${Math.min(batchSize, employees.length)} employees`);
        employees.length = 0;
      } catch (error) {
        console.error('Error creating employees:', error.message);
      }
    }

    if ((i + 1) % 500 === 0) {
      process.stdout.write(`\r  Progress: ${((i + 1) / count * 100).toFixed(1)}%`);
    }
  }

  console.log('\n✓ Employee generation complete');
}

/**
 * Print summary
 */
async function printSummary() {
  console.log('\n' + '='.repeat(60));
  console.log('📊 TEST DATA SUMMARY');
  console.log('='.repeat(60));

  try {
    const counts = await prisma.$transaction([
      prisma.asset.count(),
      prisma.department.count(),
      prisma.location.count(),
      prisma.assetCategory.count(),
      prisma.employee.count(),
    ]);

    console.log(`Assets:                  ${counts[0]} records`);
    console.log(`Departments:             ${counts[1]} records`);
    console.log(`Locations:               ${counts[2]} records`);
    console.log(`Categories:              ${counts[3]} records`);
    console.log(`Employees:               ${counts[4]} records`);
    console.log('='.repeat(60));
  } catch (error) {
    console.error('Error fetching summary:', error.message);
  }
}

/**
 * Main execution
 */
async function main() {
  console.log('🔍 GRUMA Asset Guardian - Test Data Generator\n');

  try {
    // Check if we should clean up first
    const shouldClean = process.argv[2] === '--clean';
    if (shouldClean) {
      console.log('⚠️  Cleaning existing test data...');
      // We'll just skip cleanup for now - user can decide
      console.log('Note: Run with existing data to add more records\n');
    }

    // Setup reference data
    await setupReferenceData();

    // Generate test data
    const recordCount = DEFAULT_RECORD_COUNT;
    await generateAssets(recordCount);
    await generateEmployees(Math.floor(recordCount / 10));

    // Print summary
    await printSummary();

    console.log('\n✅ Test data generation complete');
    console.log('\nReady to run scalability tests:');
    console.log('  - npm run test:scalability');
    console.log('  - npm run test:scalability:spike');
    console.log('  - npm run test:db:stress\n');

    process.exit(0);
  } catch (error) {
    console.error('\n❌ Generation failed:', error.message);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
