import { createClient } from '@supabase/supabase-js';

const url = 'https://aonhlewxrcqucmucobgm.supabase.co';
const key = 'sb_publishable_5lDPOLd5-ab3Nd7hJEzl6Q_DuK7CXsF';
const email = 'superuser@gruma.co.zw';
const password = 'GrumaAdmin123!';

const supabase = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function run() {
  const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({ email, password });
  console.log('signInError', signInError ? signInError.message : null);
  if (!signInData?.session) {
    console.log('no session');
    process.exit(signInError ? 1 : 0);
  }

  const session = signInData.session;
  const authSupabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init = {}) => {
        const headers = new Headers(init.headers);
        headers.set('Authorization', `Bearer ${session.access_token}`);
        return fetch(input, { ...init, headers });
      },
    },
  });

  const { data, error } = await authSupabase
    .from('assets')
    .insert([
      {
        name: 'Test Laptop',
        status: 'available',
        condition: 'good',
      },
    ])
    .select('id,asset_tag')
    .single();

  console.log('insertError', error ? error.message : null);
  console.log('data', data);
}

run().catch((error) => {
  console.error('unexpected error', error);
  process.exit(1);
});