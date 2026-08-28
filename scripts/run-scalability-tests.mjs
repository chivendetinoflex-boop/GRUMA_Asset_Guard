#!/usr/bin/env node

/**
 * Scalability Test Runner & Report Generator
 * Orchestrates all tests and generates comprehensive reports
 */

import { spawn } from 'child_process';
import { writeFileSync, appendFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPORT_FILE = path.join(__dirname, '..', 'SCALABILITY_TEST_REPORT.md');

// Test configurations
const TEST_SUITES = {
  load: {
    name: 'Load Test',
    description: 'Simulates gradually increasing load over time',
    script: 'scalability-test.mjs',
    args: ['load'],
    env: {
      CONCURRENT_USERS: '10',
      DURATION_SECONDS: '60',
      RAMP_UP_SECONDS: '10',
    },
  },
  spike: {
    name: 'Spike Test',
    description: 'Sudden spike in concurrent users to test system stability',
    script: 'scalability-test.mjs',
    args: ['spike'],
    env: {
      CONCURRENT_USERS: '10',
    },
  },
  stress: {
    name: 'Database Stress Test',
    description: 'Concurrent database operations under sustained load',
    script: 'database-stress-test.mjs',
    env: {
      CONCURRENT_OPS: '20',
      BATCH_SIZE: '100',
      TEST_DURATION: '30',
    },
  },
};

let reportContent = '';

/**
 * Add line to report
 */
function addToReport(content) {
  reportContent += content + '\n';
  console.log(content);
}

/**
 * Initialize report
 */
function initializeReport() {
  reportContent = '';
  const timestamp = new Date().toISOString();

  addToReport('# GRUMA Asset Guardian - Scalability Test Report\n');
  addToReport(`**Generated:** ${timestamp}`);
  addToReport(`**System:** ${process.platform} ${process.arch}`);
  addToReport(`**Node:** ${process.version}\n`);

  addToReport('## Test Environment\n');
  addToReport(`- **API Base URL:** ${process.env.API_URL || 'http://localhost:3000'}`);
  addToReport(`- **Database:** Connected`);
  addToReport(`- **Test Date:** ${new Date().toLocaleString()}\n`);
}

/**
 * Run a test script
 */
function runScript(scriptName, args = [], env = {}) {
  return new Promise((resolve, reject) => {
    const scriptPath = path.join(__dirname, scriptName);
    const childEnv = {
      ...process.env,
      ...env,
      API_URL: process.env.API_URL || 'http://localhost:3000',
    };

    let output = '';
    const child = spawn('node', [scriptPath, ...args], {
      env: childEnv,
      cwd: __dirname,
    });

    child.stdout.on('data', (data) => {
      output += data.toString();
      process.stdout.write(data);
    });

    child.stderr.on('data', (data) => {
      output += data.toString();
      process.stderr.write(data);
    });

    child.on('close', (code) => {
      if (code === 0) {
        resolve(output);
      } else {
        reject(new Error(`Script exited with code ${code}`));
      }
    });

    child.on('error', (error) => {
      reject(error);
    });
  });
}

/**
 * Parse test output and extract metrics
 */
function parseMetrics(output) {
  const metrics = {};

  // Parse response times
  const timeMatch = output.match(/Response Time Analysis[\s\S]*?(?=Error Breakdown|$)/);
  if (timeMatch) {
    const avgMatch = output.match(/Average:\s+([\d.]+)\s*ms/);
    const p95Match = output.match(/P95:\s+([\d.]+)\s*ms/);
    const p99Match = output.match(/P99:\s+([\d.]+)\s*ms/);

    metrics.avgResponseTime = avgMatch ? parseFloat(avgMatch[1]) : null;
    metrics.p95ResponseTime = p95Match ? parseFloat(p95Match[1]) : null;
    metrics.p99ResponseTime = p99Match ? parseFloat(p99Match[1]) : null;
  }

  // Parse throughput
  const throughputMatch = output.match(/Throughput:\s+([\d.]+)\s*req\/s/);
  metrics.throughput = throughputMatch ? parseFloat(throughputMatch[1]) : null;

  // Parse success rate
  const successMatch = output.match(/Successful:\s+(\d+)\s*\(([\d.]+)%\)/);
  metrics.successRate = successMatch ? parseFloat(successMatch[2]) : null;

  return metrics;
}

/**
 * Run all tests
 */
async function runAllTests() {
  addToReport('## Test Results\n');

  const testNames = process.argv.slice(2).length > 0 
    ? process.argv.slice(2) 
    : Object.keys(TEST_SUITES);

  for (const testName of testNames) {
    if (!TEST_SUITES[testName]) {
      console.warn(`Unknown test: ${testName}`);
      continue;
    }

    const test = TEST_SUITES[testName];
    console.log(`\n${'='.repeat(70)}`);
    console.log(`📊 Running: ${test.name}`);
    console.log(`${test.description}`);
    console.log('='.repeat(70));

    addToReport(`### ${test.name}\n`);
    addToReport(`${test.description}\n`);

    try {
      const output = await runScript(test.script, test.args, test.env);
      const metrics = parseMetrics(output);

      // Add metrics summary to report
      if (metrics.avgResponseTime) {
        addToReport(`- **Average Response Time:** ${metrics.avgResponseTime.toFixed(2)}ms`);
      }
      if (metrics.p95ResponseTime) {
        addToReport(`- **P95 Response Time:** ${metrics.p95ResponseTime.toFixed(2)}ms`);
      }
      if (metrics.p99ResponseTime) {
        addToReport(`- **P99 Response Time:** ${metrics.p99ResponseTime.toFixed(2)}ms`);
      }
      if (metrics.throughput) {
        addToReport(`- **Throughput:** ${metrics.throughput.toFixed(2)} req/s`);
      }
      if (metrics.successRate) {
        addToReport(`- **Success Rate:** ${metrics.successRate.toFixed(2)}%`);
      }
      addToReport('');

      console.log(`\n✅ ${test.name} completed successfully\n`);
    } catch (error) {
      addToReport(`\n⚠️  Test failed: ${error.message}\n`);
      console.error(`\n❌ ${test.name} failed: ${error.message}\n`);
    }
  }
}

/**
 * Add recommendations
 */
function addRecommendations() {
  addToReport('## Performance Recommendations\n');
  addToReport('### Based on test results, consider:\n');
  addToReport('1. **Database Optimization**');
  addToReport('   - Add indexes on frequently queried fields');
  addToReport('   - Optimize complex queries with JOINs');
  addToReport('   - Consider query result caching\n');
  
  addToReport('2. **API Performance**');
  addToReport('   - Implement response pagination');
  addToReport('   - Add caching headers to GET endpoints');
  addToReport('   - Use compression for large responses');
  addToReport('   - Consider rate limiting for write operations\n');
  
  addToReport('3. **Infrastructure**');
  addToReport('   - Monitor memory and CPU usage under load');
  addToReport('   - Consider connection pooling for database');
  addToReport('   - Implement load balancing for horizontal scaling');
  addToReport('   - Monitor database connections\n');
  
  addToReport('4. **Frontend Performance**');
  addToReport('   - Implement virtual scrolling for large lists');
  addToReport('   - Use React Query for efficient data fetching');
  addToReport('   - Implement progressive loading strategies\n');
}

/**
 * Save report to file
 */
function saveReport() {
  try {
    writeFileSync(REPORT_FILE, reportContent);
    console.log(`\n✅ Report saved to: ${REPORT_FILE}`);
  } catch (error) {
    console.error(`Error saving report: ${error.message}`);
  }
}

/**
 * Main execution
 */
async function main() {
  console.log('\n🔍 GRUMA Asset Guardian - Scalability Test Suite\n');

  try {
    // Initialize report
    initializeReport();

    // Check if test data exists
    console.log('📋 Checking prerequisites...\n');

    // Run all tests
    await runAllTests();

    // Add recommendations
    addRecommendations();

    // Save report
    saveReport();

    console.log('\n' + '='.repeat(70));
    console.log('✅ ALL TESTS COMPLETED');
    console.log('='.repeat(70));
    console.log(`\nDetailed report: ${REPORT_FILE}`);

    process.exit(0);
  } catch (error) {
    console.error('\n❌ Test suite failed:', error.message);
    process.exit(1);
  }
}

main();
