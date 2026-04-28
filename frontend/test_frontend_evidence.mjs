import fs from 'fs';

// Mock for the localStorage and fetch
global.localStorage = {
  store: {},
  getItem(key) { return this.store[key] || null; },
  setItem(key, value) { this.store[key] = value; },
  removeItem(key) { delete this.store[key]; }
};

// Polyfill import.meta.env
global.import = { meta: { env: { VITE_API_URL: 'http://localhost:8000/api' } } };

let refreshCallCount = 0;
let requestCallCount = 0;

global.fetch = async (url, options) => {
  if (url.includes('/auth/refresh')) {
    refreshCallCount++;
    console.log(`[Network] -> POST /auth/refresh (Attempt #${refreshCallCount})`);
    
    // Simulate network delay
    await new Promise(r => setTimeout(r, 100));
    return {
      ok: true,
      json: async () => ({
        access_token: 'NEW_ACCESS_TOKEN',
        refresh_token: 'NEW_REFRESH_TOKEN',
        worker_id: 1, role: 'admin'
      })
    };
  }

  // Normal request mocking
  requestCallCount++;
  console.log(`[Network] -> GET ${url} (Attempt #${requestCallCount})`);
  
  if (options && options.headers && options.headers.Authorization === 'Bearer NEW_ACCESS_TOKEN') {
    return { ok: true, status: 200, json: async () => ({ success: true }) };
  } else {
    return { ok: false, status: 401, json: async () => ({ detail: 'Unauthorized' }) };
  }
};

global.window = { location: { href: '' } };

import { api, setToken } from './src/api.js';

async function runTests() {
  console.log('='.repeat(50));
  console.log('EVIDENCE 3: Concurrent 401s triggering only ONE refresh');
  console.log('='.repeat(50));

  // Set initially expired/bad token but a valid refresh token exists
  setToken('OLD_EXPIRED_TOKEN', 'VALID_REFRESH_TOKEN');

  console.log('Starting 3 concurrent API requests with OLD expired token...');
  const results = await Promise.all([
    api.get('/mock/dashboard').catch(e => e),
    api.get('/mock/inventory').catch(e => e),
    api.get('/mock/partners').catch(e => e)
  ]);

  console.log('\n--- Results ---');
  console.log(`Total /auth/refresh network calls: ${refreshCallCount}`);
  if (refreshCallCount === 1) {
    console.log('SUCCESS: Only 1 refresh request was fired for 3 concurrent 401s!');
  } else {
    console.log(`FAILED: Expected 1, got ${refreshCallCount}`);
  }
  
  console.log('Are the original requests retried successfully?');
  const allSucceeded = results.every(r => r && r.success === true);
  if (allSucceeded) {
    console.log('SUCCESS: All pending requests resolved successfully after refresh!');
  }

  console.log('\n' + '='.repeat(50));
  console.log('EVIDENCE 5: null entity_id hiding in ActivityLogPage');
  console.log('='.repeat(50));
  
  const pageSource = fs.readFileSync('./src/pages/settings/ActivityLogPage.jsx', 'utf-8');
  if (pageSource.includes("log.entity_id ? `#${log.entity_id}` : ''")) {
    console.log("SUCCESS: ActivityLogPage renders an empty string safely rather than '#null' !!");
  } else {
    console.log("FAILED: Cannot confirm safe rendering logic in component source.");
  }
}

runTests();
