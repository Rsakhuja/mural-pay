import axios, { AxiosError } from 'axios';
import dotenv from 'dotenv';
dotenv.config();

const apiKey = process.env['MURAL_API_KEY'];
if (!apiKey) {
  console.error('MURAL_API_KEY not set in .env');
  process.exit(1);
}

const base = 'https://api-staging.muralpay.com/api';
const authHeaders = { Authorization: `Bearer ${apiKey}`, accept: 'application/json' };

async function tryGet(path: string, extraHeaders: Record<string, string> = {}) {
  try {
    const res = await axios.get(`${base}${path}`, {
      headers: { ...authHeaders, ...extraHeaders },
    });
    return { ok: true, data: res.data };
  } catch (e) {
    const err = e as AxiosError;
    return {
      ok: false,
      status: err.response?.status,
      body: err.response?.data,
    };
  }
}

async function main() {
  // Try /accounts without on-behalf-of — some implementations return the linked org's accounts
  console.log('--- GET /accounts (no on-behalf-of) ---');
  const accounts = await tryGet('/accounts');
  console.log(JSON.stringify(accounts, null, 2));

  // Try /me to get the authenticated identity
  console.log('\n--- GET /me ---');
  const me = await tryGet('/me');
  console.log(JSON.stringify(me, null, 2));

  // Try /users/me
  console.log('\n--- GET /users/me ---');
  const usersMe = await tryGet('/users/me');
  console.log(JSON.stringify(usersMe, null, 2));

  // Try /api-keys/me or /api-keys/info to get the org linked to this key
  console.log('\n--- GET /api-keys/me ---');
  const keyInfo = await tryGet('/api-keys/me');
  console.log(JSON.stringify(keyInfo, null, 2));
}

main().catch(console.error);
