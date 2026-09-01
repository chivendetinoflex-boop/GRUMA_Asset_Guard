const apiUrl = process.env.API_URL || 'http://localhost:3000/api';
const email = 'superuser@gruma.co.zw';
const password = 'GrumaAdmin123!';

async function run() {
  try {
    // Login to get authentication token
    const loginResponse = await fetch(`${apiUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });

    if (!loginResponse.ok) {
      console.log('Login failed:', loginResponse.statusText);
      process.exit(1);
    }

    const loginData = await loginResponse.json();
    const token = loginData.token || loginData.access_token;

    if (!token) {
      console.log('No token received from login');
      process.exit(1);
    }

    // Create test asset
    const assetResponse = await fetch(`${apiUrl}/assets`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify({
        name: 'Test Laptop',
        status: 'available',
        condition: 'good',
      }),
    });

    if (!assetResponse.ok) {
      console.log('Asset creation failed:', assetResponse.statusText);
      process.exit(1);
    }

    const assetData = await assetResponse.json();
    console.log('Asset created successfully');
    console.log('data', { id: assetData.id, asset_tag: assetData.asset_tag });
  } catch (error) {
    console.error('unexpected error', error);
    process.exit(1);
  }
}

run();
});