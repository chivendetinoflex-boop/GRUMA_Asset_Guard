# GRUMA Asset Guardian - Scalability Testing Guide

## Overview

This guide explains how to run comprehensive scalability tests on the GRUMA Asset Guardian system. The test suite includes load testing, spike testing, and database stress testing.

## Quick Start

### 1. Prerequisites

Ensure the system is running:
```bash
# Terminal 1: Start the API server
npm run dev:backend

# Terminal 2: Optional - Start the frontend
npm run dev:frontend
```

### 2. Generate Test Data

Before running tests, generate test data (1000 assets + 100 employees):

```bash
cd apps/api
node ../../scripts/generate-test-data.mjs
```

To generate a custom amount of records:

```bash
RECORD_COUNT=5000 node ../../scripts/generate-test-data.mjs
```

### 3. Run Tests

#### Option A: Run Individual Tests

**Load Test** - Gradually increasing concurrent users:
```bash
cd apps/api
node ../../scripts/scalability-test.mjs load
```

**Spike Test** - Sudden surge in load:
```bash
cd apps/api
node ../../scripts/scalability-test.mjs spike
```

**Database Stress Test** - Database-focused operations:
```bash
cd apps/api
node ../../scripts/database-stress-test.mjs
```

#### Option B: Run All Tests Together

```bash
cd apps/api
node ../../scripts/run-scalability-tests.mjs
```

Or specific tests:
```bash
node ../../scripts/run-scalability-tests.mjs load spike stress
```

## Configuration

### Environment Variables

Control test behavior via environment variables:

```bash
# Load Test Configuration
CONCURRENT_USERS=10        # Number of simultaneous users
DURATION_SECONDS=60        # Test duration in seconds
RAMP_UP_SECONDS=10         # Ramp-up time before sustained load
API_URL=http://localhost:3000

# Spike Test Configuration
CONCURRENT_USERS=10        # Base users (spikes to 3x)

# Database Stress Test Configuration
CONCURRENT_OPS=20          # Concurrent database operations
BATCH_SIZE=100             # Records per batch operation
TEST_DURATION=30           # Test duration in seconds

# Test Data Generator
RECORD_COUNT=1000          # Number of test records to generate
```

### Example: Custom Load Test

```bash
cd apps/api
CONCURRENT_USERS=50 DURATION_SECONDS=120 RAMP_UP_SECONDS=30 \
  node ../../scripts/scalability-test.mjs load
```

## Test Types Explained

### Load Test

**Purpose:** Determine system behavior under gradually increasing load.

**What it does:**
- Starts with few concurrent users
- Gradually ramps up to target concurrency over 10 seconds
- Maintains target load for specified duration
- Mixes read and write operations (60% reads, 40% writes)

**Metrics:**
- Throughput (requests per second)
- Average response time
- P95 and P99 percentiles
- Error rate

**Success Criteria:**
- < 5% error rate
- P99 response time < 1000ms for reads
- Throughput > 10 req/s

### Spike Test

**Purpose:** Evaluate system stability during sudden traffic spikes.

**What it does:**
- Starts with baseline load
- Suddenly spikes to 3x concurrent users
- Measures recovery time and stability
- Duration: 30 seconds

**Metrics:**
- Recovery time after spike
- Max response times under spike
- Error rate during spike

**Success Criteria:**
- System doesn't crash
- Recovery < 5 seconds
- Error rate spike < 20%

### Database Stress Test

**Purpose:** Identify database performance limits and bottlenecks.

**Test Scenarios:**
1. **Bulk Insert** - Insert 100 records in one transaction
2. **Concurrent Reads** - 20 simultaneous read operations
3. **Concurrent Writes** - 20 simultaneous INSERT operations
4. **Complex Queries** - Queries with multiple JOINs
5. **Mixed Operations** - Realistic 30s sustained load (30% reads, 20% writes, 50% complex)

**Metrics:**
- Operations per second
- Average query time
- P95/P99 latency
- Error count by type

**Success Criteria:**
- > 80% success rate
- Average query < 100ms
- P99 < 500ms

## Understanding Results

### Response Time Metrics

- **Min/Max**: Minimum and maximum response times observed
- **Average**: Mean response time across all requests
- **Median**: 50th percentile (middle value)
- **P95**: 95% of requests complete within this time
- **P99**: 99% of requests complete within this time

### Example Interpretation

```
Throughput:              25.50 req/s
Average:                 35.42 ms
P95:                     87.23 ms
P99:                     142.15 ms
```

This means:
- System handles ~25 requests per second
- Typical response is ~35ms
- 95% of requests finish within 87ms
- 99% finish within 142ms

## Performance Benchmarks

### Target Metrics (for 10 concurrent users)

| Metric | Target | Warning | Critical |
|--------|--------|---------|----------|
| Throughput | > 15 req/s | 10-15 req/s | < 10 req/s |
| Avg Response | < 50ms | 50-100ms | > 100ms |
| P95 Response | < 100ms | 100-200ms | > 200ms |
| P99 Response | < 200ms | 200-500ms | > 500ms |
| Success Rate | > 99% | 95-99% | < 95% |
| Error Rate | < 1% | 1-5% | > 5% |

### Scaling Expectations

Performance should scale roughly linearly:
- 10 users → baseline performance
- 20 users → ~80% baseline performance
- 50 users → ~50-60% baseline performance
- 100 users → ~30-40% baseline performance

## Common Issues & Solutions

### High Response Times

**Symptoms:** P99 > 500ms, average > 100ms

**Possible causes:**
- Database connection pool exhausted
- Slow database queries (missing indexes)
- Network latency
- API processing bottleneck

**Solutions:**
1. Check database connection pool size
2. Profile slow queries with EXPLAIN
3. Add database indexes on frequently queried fields
4. Reduce response payload size
5. Implement caching

### High Error Rate

**Symptoms:** Error rate > 5%

**Possible causes:**
- Database transaction conflicts
- Memory exhaustion
- Connection timeouts
- Unhandled exceptions

**Solutions:**
1. Check server logs for errors
2. Monitor memory/CPU during test
3. Increase database connection timeout
4. Implement retry logic with exponential backoff
5. Add error handling middleware

### Throughput Plateau

**Symptoms:** Throughput stays constant despite more users

**Possible causes:**
- Database bottleneck (single-threaded constraint)
- API request queue full
- Insufficient server resources
- Database connection pool limit hit

**Solutions:**
1. Scale database reads (read replicas)
2. Increase connection pool size
3. Add more API server instances
4. Optimize slow queries
5. Implement circuit breaker pattern

## Output Files

### Generated Reports

- `SCALABILITY_TEST_REPORT.md` - Complete test results and recommendations

### Test Data

- Database records in MySQL (not exported, queried during tests)

## Advanced Usage

### Custom Test Scenarios

To create custom test scenarios, modify the test scripts:

```bash
# Edit to add custom workflows
vim scripts/scalability-test.mjs
```

The `simulateUserWorkflow()` function defines the test operations.

### Monitoring During Tests

In a separate terminal, monitor system resources:

```bash
# CPU and Memory usage
watch -n 1 'ps aux | grep node'

# Database connections
mysql> SHOW PROCESSLIST;

# Network stats
netstat -an | grep ESTABLISHED | wc -l
```

### Continuous Integration

Add to CI/CD pipeline:

```yaml
# Example GitHub Actions
- name: Run Scalability Tests
  run: |
    cd apps/api
    npm run test:scalability:generate
    npm run test:all:scalability
```

## Best Practices

1. **Baseline First**: Run tests on clean system to establish baseline
2. **Consistent Environment**: Keep test environment consistent for comparisons
3. **Multiple Runs**: Run tests multiple times and average results
4. **Monitor Everything**: Check logs, metrics, and resource usage during tests
5. **Load Gradually**: Start with lower loads before extreme stress tests
6. **Clean Data**: Use fresh test data for each major test suite
7. **Document Changes**: Record any system changes that affect performance

## Troubleshooting

### Script Won't Run

```bash
# Ensure Node.js is installed
node --version

# Make scripts executable
chmod +x scripts/*.mjs

# Try running with explicit node
node scripts/scalability-test.mjs load
```

### Database Connection Errors

```bash
# Check database is running
mysql -u root -p -e "SELECT 1;"

# Verify Prisma connection
cd apps/api
npx prisma db execute --stdin < /dev/null
```

### No Test Data

```bash
# Generate test data
node scripts/generate-test-data.mjs

# Verify with
npx prisma studio
```

## Support & Questions

For issues or questions about scalability testing:

1. Check logs: `SCALABILITY_TEST_REPORT.md`
2. Review error messages in terminal output
3. Consult "Common Issues & Solutions" section above
4. Check database logs: `/var/log/mysql/error.log` (Linux) or Event Viewer (Windows)

## Next Steps After Testing

1. **Analyze Results**: Review metrics against benchmarks
2. **Identify Bottlenecks**: Find where performance degrades
3. **Optimize**: Implement performance improvements
4. **Re-test**: Verify improvements with another test run
5. **Monitor Production**: Use similar metrics in production monitoring

---

**Last Updated:** 2026-08-26
**Version:** 1.0
