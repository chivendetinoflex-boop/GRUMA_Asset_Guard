#!/usr/bin/env node

/**
 * Database Stress Test for GRUMA Asset Guardian
 * Tests database performance with concurrent operations
 */

import { PrismaClient } from '@prisma/client';
import { performance } from 'perf_hooks';

const prisma = new PrismaClient();

const CONCURRENT_OPERATIONS = parseInt(process.env.CONCURRENT_OPS || '20', 10);
const BATCH_SIZE = parseInt(process.env.BATCH_SIZE || '100', 10);
const TEST_DURATION = parseInt(process.env.TEST_DURATION || '30', 10); // seconds

const metrics = {
  operations: 0,
  successful: 0,
  failed: 0,
  responseTimes: [],
  errorCounts: {},
  startTime: Date.now(),
  endTime: null,
};

/**
 * Generate random asset data
 */
function generateAssetData() {
  return {
    assetTag: `TEST-${Math.random().toString(36).substring(7).toUpperCase()}`,
    name: `Stress Test Asset ${Math.random().toString(36).substring(7)}`,
    serialNumber: `SN-${Math.random().toString(36).substring(7).toUpperCase()}`,
    brand: `Brand ${Math.floor(Math.random() * 10)}`,
    model: `Model ${Math.floor(Math.random() * 100)}`,
    purchaseDate: new Date(Date.now() - Math.random() * 31536000000),
    purchaseCost: new (require('@prisma/client').Prisma.Decimal)(Math.floor(Math.random() * 100000) + 1000),
    currency: 'USD',
    condition: 'good',
    status: 'available',
    usefulLifeYears: 5,
    depreciationMethod: 'straight_line',
    residualValue: new (require('@prisma/client').Prisma.Decimal)(0),
  };
}

/**
 * Measure operation
 */
async function measureOperation(name, fn) {
  const startTime = performance.now();
  try {
    const result = await fn();
    const duration = performance.now() - startTime;
    metrics.operations++;
    metrics.successful++;
    metrics.responseTimes.push(duration);
    return { success: true, duration, result };
  } catch (error) {
    const duration = performance.now() - startTime;
    metrics.operations++;
    metrics.failed++;
    const errorType = error.code || error.name || 'UNKNOWN_ERROR';
    metrics.errorCounts[errorType] = (metrics.errorCounts[errorType] || 0) + 1;
    return { success: false, duration, error: error.message };
  }
}

/**
 * Test: Bulk insert
 */
async function testBulkInsert() {
  console.log('\n🔧 TEST 1: Bulk Insert Performance');
  console.log('-'.repeat(60));

  const assets = Array.from({ length: BATCH_SIZE }, () => generateAssetData());
  const result = await measureOperation('Bulk Insert', async () => {
    return await prisma.asset.createMany({
      data: assets,
    });
  });

  if (result.success) {
    console.log(`✓ Inserted ${result.result.count} records in ${result.duration.toFixed(2)}ms`);
    console.log(`  Average per record: ${(result.duration / BATCH_SIZE).toFixed(2)}ms`);
  } else {
    console.log(`✗ Bulk insert failed: ${result.error}`);
  }
}

/**
 * Test: Concurrent reads
 */
async function testConcurrentReads() {
  console.log('\n🔧 TEST 2: Concurrent Read Performance');
  console.log('-'.repeat(60));

  const promises = Array.from({ length: CONCURRENT_OPERATIONS }, (_, i) =>
    measureOperation(`Read ${i}`, () => 
      prisma.asset.findMany({
        where: { deletedAt: null },
        take: 50,
      })
    )
  );

  const results = await Promise.all(promises);
  const successful = results.filter(r => r.success);
  const avgDuration = successful.reduce((a, b) => a + b.duration, 0) / successful.length;

  console.log(`✓ Completed ${successful.length}/${CONCURRENT_OPERATIONS} concurrent reads`);
  console.log(`  Average response time: ${avgDuration.toFixed(2)}ms`);
  console.log(`  Min: ${Math.min(...successful.map(r => r.duration)).toFixed(2)}ms`);
  console.log(`  Max: ${Math.max(...successful.map(r => r.duration)).toFixed(2)}ms`);
}

/**
 * Test: Concurrent writes
 */
async function testConcurrentWrites() {
  console.log('\n🔧 TEST 3: Concurrent Write Performance');
  console.log('-'.repeat(60));

  const promises = Array.from({ length: CONCURRENT_OPERATIONS }, (_, i) =>
    measureOperation(`Write ${i}`, () => 
      prisma.asset.create({
        data: generateAssetData(),
      })
    )
  );

  const results = await Promise.all(promises);
  const successful = results.filter(r => r.success);
  const avgDuration = successful.reduce((a, b) => a + b.duration, 0) / successful.length;

  console.log(`✓ Completed ${successful.length}/${CONCURRENT_OPERATIONS} concurrent writes`);
  console.log(`  Average response time: ${avgDuration.toFixed(2)}ms`);
  console.log(`  Min: ${Math.min(...successful.map(r => r.duration)).toFixed(2)}ms`);
  console.log(`  Max: ${Math.max(...successful.map(r => r.duration)).toFixed(2)}ms`);
}

/**
 * Test: Complex query with joins
 */
async function testComplexQueries() {
  console.log('\n🔧 TEST 4: Complex Query Performance');
  console.log('-'.repeat(60));

  const promises = Array.from({ length: CONCURRENT_OPERATIONS }, (_, i) =>
    measureOperation(`Complex Query ${i}`, () => 
      prisma.asset.findMany({
        where: { deletedAt: null },
        include: {
          category: true,
          department: true,
          location: true,
          custodian: { include: { user: true } },
        },
        take: 20,
      })
    )
  );

  const results = await Promise.all(promises);
  const successful = results.filter(r => r.success);
  const avgDuration = successful.reduce((a, b) => a + b.duration, 0) / successful.length;

  console.log(`✓ Completed ${successful.length}/${CONCURRENT_OPERATIONS} complex queries`);
  console.log(`  Average response time: ${avgDuration.toFixed(2)}ms`);
  console.log(`  Min: ${Math.min(...successful.map(r => r.duration)).toFixed(2)}ms`);
  console.log(`  Max: ${Math.max(...successful.map(r => r.duration)).toFixed(2)}ms`);
}

/**
 * Test: Stress test with mixed operations
 */
async function testMixedOperations() {
  console.log('\n🔧 TEST 5: Sustained Load Test (Mixed Operations)');
  console.log('-'.repeat(60));

  const testStartTime = Date.now();
  const testEndTime = testStartTime + TEST_DURATION * 1000;
  const operations = [];

  const statusInterval = setInterval(() => {
    const elapsed = ((Date.now() - testStartTime) / 1000).toFixed(1);
    const opsPerSec = (metrics.successful / ((Date.now() - testStartTime) / 1000)).toFixed(2);
    process.stdout.write(`\r  Elapsed: ${elapsed}s | Operations: ${metrics.successful} | Ops/sec: ${opsPerSec} | Errors: ${metrics.failed}`);
  }, 500);

  while (Date.now() < testEndTime) {
    const operationType = Math.random();
    
    let operation;
    if (operationType < 0.3) {
      // 30% reads
      operation = measureOperation('Mixed Read', () =>
        prisma.asset.findMany({ where: { deletedAt: null }, take: 10 })
      );
    } else if (operationType < 0.5) {
      // 20% writes
      operation = measureOperation('Mixed Write', () =>
        prisma.asset.create({ data: generateAssetData() })
      );
    } else {
      // 50% complex queries
      operation = measureOperation('Mixed Complex', () =>
        prisma.asset.findMany({
          where: { deletedAt: null },
          include: { category: true, department: true },
          take: 5,
        })
      );
    }

    operations.push(operation);

    // Limit concurrent operations
    if (operations.length >= CONCURRENT_OPERATIONS) {
      await Promise.race(operations);
      operations.splice(operations.findIndex(op => op.settled), 1);
    }
  }

  clearInterval(statusInterval);
  await Promise.all(operations);

  const avgDuration = metrics.responseTimes.reduce((a, b) => a + b, 0) / metrics.responseTimes.length;
  console.log(`\n  ✓ Test completed`);
  console.log(`  Total operations: ${metrics.successful} successful, ${metrics.failed} failed`);
  console.log(`  Average operation time: ${avgDuration.toFixed(2)}ms`);
  console.log(`  Operations per second: ${(metrics.successful / TEST_DURATION).toFixed(2)}`);
}

/**
 * Calculate database statistics
 */
async function getDatabaseStats() {
  console.log('\n📊 Database Statistics');
  console.log('-'.repeat(60));

  try {
    const assetCount = await prisma.asset.count();
    const departments = await prisma.department.count();
    const employees = await prisma.employee.count();

    console.log(`Total Assets:            ${assetCount}`);
    console.log(`Total Departments:       ${departments}`);
    console.log(`Total Employees:         ${employees}`);
  } catch (error) {
    console.error('Error fetching stats:', error.message);
  }
}

/**
 * Print final report
 */
function printReport() {
  const duration = (metrics.endTime - metrics.startTime) / 1000;
  const responseTimes = metrics.responseTimes;
  
  if (responseTimes.length === 0) {
    console.log('No successful operations to report');
    return;
  }

  const sorted = responseTimes.sort((a, b) => a - b);
  const stats = {
    min: sorted[0],
    max: sorted[sorted.length - 1],
    avg: responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length,
    median: sorted[Math.floor(sorted.length / 2)],
    p95: sorted[Math.floor(sorted.length * 0.95)],
    p99: sorted[Math.floor(sorted.length * 0.99)],
  };

  console.log('\n' + '='.repeat(60));
  console.log('📈 DATABASE STRESS TEST REPORT');
  console.log('='.repeat(60));

  console.log('\n📊 SUMMARY');
  console.log('-'.repeat(60));
  console.log(`Total Duration:          ${duration.toFixed(2)} seconds`);
  console.log(`Total Operations:        ${metrics.operations}`);
  console.log(`Successful:              ${metrics.successful} (${((metrics.successful / metrics.operations) * 100).toFixed(2)}%)`);
  console.log(`Failed:                  ${metrics.failed} (${((metrics.failed / metrics.operations) * 100).toFixed(2)}%)`);
  console.log(`Throughput:              ${(metrics.successful / duration).toFixed(2)} ops/s`);

  console.log('\n⏱️  RESPONSE TIME ANALYSIS');
  console.log('-'.repeat(60));
  console.log(`Min:                     ${stats.min.toFixed(2)} ms`);
  console.log(`Max:                     ${stats.max.toFixed(2)} ms`);
  console.log(`Average:                 ${stats.avg.toFixed(2)} ms`);
  console.log(`Median:                  ${stats.median.toFixed(2)} ms`);
  console.log(`P95:                     ${stats.p95.toFixed(2)} ms`);
  console.log(`P99:                     ${stats.p99.toFixed(2)} ms`);

  if (Object.keys(metrics.errorCounts).length > 0) {
    console.log('\n❌ ERROR BREAKDOWN');
    console.log('-'.repeat(60));
    for (const [type, count] of Object.entries(metrics.errorCounts)) {
      console.log(`${type}:${' '.repeat(20 - type.length)} ${count} errors`);
    }
  }

  console.log('\n' + '='.repeat(60));
}

/**
 * Main execution
 */
async function main() {
  console.log('🔍 GRUMA Asset Guardian - Database Stress Testing\n');

  try {
    // Check database connection
    await prisma.$queryRaw`SELECT 1`;
    console.log('✓ Database connected\n');

    // Run tests
    await testBulkInsert();
    await testConcurrentReads();
    await testConcurrentWrites();
    await testComplexQueries();
    await testMixedOperations();
    await getDatabaseStats();

    metrics.endTime = Date.now();
    printReport();

    if (metrics.failed > 0) {
      console.warn('\n⚠️  Some operations failed. Check error breakdown above.');
      process.exit(1);
    } else {
      console.log('\n✅ All tests completed successfully');
      process.exit(0);
    }
  } catch (error) {
    console.error('\n❌ Test failed:', error.message);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
