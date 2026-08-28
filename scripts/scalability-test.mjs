#!/usr/bin/env node

/**
 * Scalability Test Suite for GRUMA Asset Guardian
 * Tests load, stress, and endurance scenarios
 */

import http from 'http';
import https from 'https';
import { performance } from 'perf_hooks';

const BASE_URL = process.env.API_URL || 'http://localhost:3000';
const JWT_TOKEN = process.env.JWT_TOKEN || 'test-token';
const CONCURRENT_USERS = parseInt(process.env.CONCURRENT_USERS || '10', 10);
const DURATION_SECONDS = parseInt(process.env.DURATION_SECONDS || '60', 10);
const RAMP_UP_SECONDS = parseInt(process.env.RAMP_UP_SECONDS || '10', 10);

// Parse URL to get protocol
const isHttps = BASE_URL.startsWith('https');
const client = isHttps ? https : http;

// Test data
let testAssets = [];
let testRequests = [];
const metrics = {
  totalRequests: 0,
  successfulRequests: 0,
  failedRequests: 0,
  responseTimes: [],
  errorCounts: {},
  startTime: Date.now(),
  endTime: null,
};

/**
 * Make HTTP request helper
 */
function makeRequest(method, path, body = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE_URL);
    const options = {
      method,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${JWT_TOKEN}`,
      },
      hostname: url.hostname,
      port: url.port,
      pathname: url.pathname + url.search,
    };

    const startTime = performance.now();

    const req = client.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        const endTime = performance.now();
        const responseTime = endTime - startTime;

        metrics.totalRequests++;
        metrics.responseTimes.push(responseTime);

        if (res.statusCode >= 200 && res.statusCode < 300) {
          metrics.successfulRequests++;
        } else {
          metrics.failedRequests++;
          metrics.errorCounts[res.statusCode] = (metrics.errorCounts[res.statusCode] || 0) + 1;
        }

        try {
          resolve({ status: res.statusCode, body: JSON.parse(data), responseTime });
        } catch (e) {
          resolve({ status: res.statusCode, body: data, responseTime });
        }
      });
    });

    req.on('error', (error) => {
      metrics.totalRequests++;
      metrics.failedRequests++;
      metrics.errorCounts['NETWORK_ERROR'] = (metrics.errorCounts['NETWORK_ERROR'] || 0) + 1;
      console.error(`Network error: ${error.message}`);
      reject(error);
    });

    if (body) {
      req.write(JSON.stringify(body));
    }
    req.end();
  });
}

/**
 * Generate test data
 */
async function generateTestData() {
  console.log('\n📊 Generating test data...');
  const assetPayloads = [];
  const requestPayloads = [];

  for (let i = 0; i < 50; i++) {
    assetPayloads.push({
      name: `Test Asset ${i}`,
      category_id: 'cat-001',
      serial_number: `SN-${Math.random().toString(36).substring(7)}`,
      purchase_date: new Date(Date.now() - Math.random() * 31536000000).toISOString().split('T')[0],
      purchase_cost: Math.floor(Math.random() * 100000) + 1000,
      currency: 'USD',
      useful_life_years: 5,
      depreciation_method: 'straight_line',
      residual_value: 0,
      notes: `Generated test asset for scalability testing - iteration ${i}`,
    });
  }

  for (let i = 0; i < 30; i++) {
    requestPayloads.push({
      title: `Test Request ${i}`,
      description: `Generated request for scalability testing - iteration ${i}`,
      type: 'ASSET_REQUISITION',
      priority: 'medium',
    });
  }

  testAssets = assetPayloads;
  testRequests = requestPayloads;
  console.log(`✓ Created ${testAssets.length} asset templates and ${testRequests.length} request templates`);
}

/**
 * Simulate user workflow
 */
async function simulateUserWorkflow() {
  try {
    // Random workflow: mix of reads and writes
    const workflows = [
      async () => makeRequest('GET', '/assets'),
      async () => makeRequest('GET', '/assets?search=Test'),
      async () => makeRequest('GET', '/requests'),
      async () => {
        const asset = testAssets[Math.floor(Math.random() * testAssets.length)];
        return makeRequest('POST', '/assets', asset);
      },
      async () => {
        const request = testRequests[Math.floor(Math.random() * testRequests.length)];
        return makeRequest('POST', '/requests', request);
      },
    ];

    const workflow = workflows[Math.floor(Math.random() * workflows.length)];
    return await workflow();
  } catch (error) {
    console.error('Workflow error:', error.message);
    throw error;
  }
}

/**
 * Run load test with ramp-up
 */
async function runLoadTest() {
  console.log('\n🚀 Starting Load Test');
  console.log(`   Base URL: ${BASE_URL}`);
  console.log(`   Target Concurrent Users: ${CONCURRENT_USERS}`);
  console.log(`   Ramp-up: ${RAMP_UP_SECONDS}s | Duration: ${DURATION_SECONDS}s`);
  console.log(`   Total test time: ${RAMP_UP_SECONDS + DURATION_SECONDS}s`);

  const testStartTime = Date.now();
  const rampUpEndTime = testStartTime + RAMP_UP_SECONDS * 1000;
  const testEndTime = testStartTime + (RAMP_UP_SECONDS + DURATION_SECONDS) * 1000;

  let activeUsers = 0;
  const activeTasks = new Set();

  const rampUpInterval = setInterval(() => {
    const now = Date.now();
    if (now > rampUpEndTime) {
      clearInterval(rampUpInterval);
      activeUsers = CONCURRENT_USERS;
    } else {
      const progress = (now - testStartTime) / (RAMP_UP_SECONDS * 1000);
      activeUsers = Math.floor(CONCURRENT_USERS * progress);
    }
  }, 100);

  return new Promise((resolve) => {
    const taskInterval = setInterval(async () => {
      const now = Date.now();

      // Add new tasks to reach target
      while (activeTasks.size < activeUsers && now < testEndTime) {
        const task = simulateUserWorkflow()
          .catch((error) => console.error('Task error:', error.message))
          .finally(() => activeTasks.delete(task));
        activeTasks.add(task);
      }

      // Log progress
      if (Math.floor(metrics.totalRequests / 10) % 1 === 0) {
        process.stdout.write(
          `\rRequests: ${metrics.totalRequests} | Active: ${activeTasks.size} | Avg RT: ${(metrics.responseTimes.reduce((a, b) => a + b, 0) / metrics.responseTimes.length || 0).toFixed(2)}ms`
        );
      }

      // Stop if test time exceeded
      if (now >= testEndTime) {
        clearInterval(taskInterval);
        clearInterval(rampUpInterval);

        // Wait for remaining tasks
        await Promise.all(Array.from(activeTasks));
        metrics.endTime = Date.now();
        console.log('\n');
        resolve();
      }
    }, 100);
  });
}

/**
 * Run spike test
 */
async function runSpikeTest() {
  console.log('\n⚡ Starting Spike Test');
  console.log(`   Sudden spike to ${CONCURRENT_USERS * 3} users`);

  const testStartTime = Date.now();
  const testEndTime = testStartTime + 30 * 1000; // 30 second spike

  const activeTasks = new Set();
  let spikeStarted = false;

  return new Promise((resolve) => {
    const taskInterval = setInterval(async () => {
      const now = Date.now();
      const timeSinceStart = (now - testStartTime) / 1000;

      // Start spike at 5 seconds
      if (timeSinceStart >= 5 && !spikeStarted) {
        spikeStarted = true;
        console.log(`   Spike triggered at ${timeSinceStart.toFixed(1)}s`);
      }

      const targetUsers = spikeStarted ? CONCURRENT_USERS * 3 : CONCURRENT_USERS / 2;

      // Maintain active tasks
      while (activeTasks.size < targetUsers && now < testEndTime) {
        const task = simulateUserWorkflow()
          .catch(() => {})
          .finally(() => activeTasks.delete(task));
        activeTasks.add(task);
      }

      process.stdout.write(
        `\rTime: ${timeSinceStart.toFixed(1)}s | Active: ${activeTasks.size} | Requests: ${metrics.totalRequests}`
      );

      if (now >= testEndTime) {
        clearInterval(taskInterval);
        await Promise.all(Array.from(activeTasks));
        metrics.endTime = Date.now();
        console.log('\n');
        resolve();
      }
    }, 100);
  });
}

/**
 * Calculate statistics
 */
function calculateStats() {
  const times = metrics.responseTimes;
  if (times.length === 0) return {};

  const sorted = times.sort((a, b) => a - b);
  return {
    min: sorted[0],
    max: sorted[sorted.length - 1],
    avg: times.reduce((a, b) => a + b, 0) / times.length,
    median: sorted[Math.floor(sorted.length / 2)],
    p95: sorted[Math.floor(sorted.length * 0.95)],
    p99: sorted[Math.floor(sorted.length * 0.99)],
  };
}

/**
 * Print report
 */
function printReport() {
  const duration = (metrics.endTime - metrics.startTime) / 1000;
  const stats = calculateStats();
  const throughput = metrics.successfulRequests / duration;

  console.log('\n' + '='.repeat(70));
  console.log('📈 SCALABILITY TEST REPORT');
  console.log('='.repeat(70));

  console.log('\n📊 SUMMARY');
  console.log('-'.repeat(70));
  console.log(`Total Duration:          ${duration.toFixed(2)} seconds`);
  console.log(`Total Requests:          ${metrics.totalRequests}`);
  console.log(`Successful:              ${metrics.successfulRequests} (${((metrics.successfulRequests / metrics.totalRequests) * 100).toFixed(2)}%)`);
  console.log(`Failed:                  ${metrics.failedRequests} (${((metrics.failedRequests / metrics.totalRequests) * 100).toFixed(2)}%)`);
  console.log(`Throughput:              ${throughput.toFixed(2)} req/s`);

  console.log('\n⏱️  RESPONSE TIME ANALYSIS');
  console.log('-'.repeat(70));
  console.log(`Min:                     ${stats.min.toFixed(2)} ms`);
  console.log(`Max:                     ${stats.max.toFixed(2)} ms`);
  console.log(`Average:                 ${stats.avg.toFixed(2)} ms`);
  console.log(`Median:                  ${stats.median.toFixed(2)} ms`);
  console.log(`P95:                     ${stats.p95.toFixed(2)} ms`);
  console.log(`P99:                     ${stats.p99.toFixed(2)} ms`);

  if (Object.keys(metrics.errorCounts).length > 0) {
    console.log('\n❌ ERROR BREAKDOWN');
    console.log('-'.repeat(70));
    for (const [code, count] of Object.entries(metrics.errorCounts)) {
      console.log(`${code}:${' '.repeat(21 - code.length)} ${count} errors`);
    }
  }

  console.log('\n' + '='.repeat(70));
}

/**
 * Main test execution
 */
async function main() {
  console.log('🔍 GRUMA Asset Guardian - Scalability Testing Suite\n');

  try {
    // Setup
    await generateTestData();

    // Run tests
    const testMode = process.argv[2] || 'load';
    metrics.startTime = Date.now();

    if (testMode === 'load') {
      await runLoadTest();
    } else if (testMode === 'spike') {
      await runSpikeTest();
    } else {
      console.log(`Unknown test mode: ${testMode}`);
      console.log('Available modes: load, spike');
      process.exit(1);
    }

    // Report
    printReport();

    // Exit status
    const errorRate = metrics.failedRequests / metrics.totalRequests;
    if (errorRate > 0.05) {
      console.warn('⚠️  High error rate detected (> 5%)');
      process.exit(1);
    } else {
      console.log('\n✅ Test completed successfully');
      process.exit(0);
    }
  } catch (error) {
    console.error('\n❌ Test failed:', error);
    process.exit(1);
  }
}

main();
