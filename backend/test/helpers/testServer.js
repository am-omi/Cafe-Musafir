import { spawn } from 'node:child_process';
import net from 'node:net';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server-core';
import mongoose from 'mongoose';
import { Admin, Owner, OwnerAccount, Product, Table } from '../../src/models/index.js';

const SERVER_ENTRY = fileURLToPath(new URL('../../src/server.js', import.meta.url));
const STARTUP_TIMEOUT_MS = 20_000;

export const ADMIN_LOGIN = { email: 'admin@example.test', password: 'admin-password' };
export const OWNER_LOGIN = { email: 'owner-one@example.test', password: 'owner-password' };

const getFreePort = () => new Promise((resolve, reject) => {
  const probe = net.createServer();
  probe.once('error', reject);
  probe.listen(0, () => {
    const { port } = probe.address();
    probe.close(() => resolve(port));
  });
});

async function waitUntilHealthy(baseUrl, child, getOutput) {
  const deadline = Date.now() + STARTUP_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) break;
    try {
      const response = await fetch(`${baseUrl}/api/health`);
      if (response.ok) return;
    } catch { /* The server is not listening yet. */ }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`Test server did not start:\n${getOutput()}`);
}

async function seedFixtures() {
  const [ownerOne, ownerTwo] = await Owner.create([
    { name: 'Owner One', code: 1 },
    { name: 'Owner Two', code: 2 }
  ]);
  const [tea, fuska] = await Product.create([
    { name: 'Tea', price: 20, category: 'Drinks', owner: ownerOne._id },
    { name: 'Fuska', price: 50, category: 'Snacks', owner: ownerTwo._id }
  ]);
  const table = await Table.create({ name: 'Table 01', number: '01', qrIdentifier: 'table-test-01' });
  await Admin.create({
    name: 'Admin',
    email: ADMIN_LOGIN.email,
    passwordHash: await bcrypt.hash(ADMIN_LOGIN.password, 4)
  });
  await OwnerAccount.create({
    name: 'Owner One',
    email: OWNER_LOGIN.email,
    passwordHash: await bcrypt.hash(OWNER_LOGIN.password, 4),
    owner: ownerOne._id
  });
  return { ownerOne, ownerTwo, tea, fuska, table };
}

/** Runs the real server against a throwaway in-memory database. */
export async function startTestServer() {
  const database = await MongoMemoryServer.create();
  const uri = database.getUri('cafe-musafir-test');
  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  let output = '';

  const child = spawn(process.execPath, [SERVER_ENTRY], {
    env: {
      ...process.env,
      NODE_ENV: 'test',
      PORT: String(port),
      MONGODB_URI: uri,
      JWT_SECRET: 'test-secret',
      CLIENT_URL: 'http://localhost:5173',
      PUBLIC_CLIENT_URL: 'http://localhost:5173'
    }
  });
  child.stdout.on('data', (chunk) => { output += chunk; });
  child.stderr.on('data', (chunk) => { output += chunk; });

  const stop = async () => {
    await mongoose.disconnect();
    if (child.exitCode === null) {
      const exited = new Promise((resolve) => child.once('exit', resolve));
      child.kill();
      await exited;
    }
    await database.stop();
  };

  const request = async (method, path, { body, token, headers = {} } = {}) => {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        ...(body && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
        ...headers
      },
      body: body && JSON.stringify(body)
    });
    const type = response.headers.get('content-type') || '';
    const data = type.includes('json') ? await response.json() : Buffer.from(await response.arrayBuffer());
    return { status: response.status, headers: response.headers, data };
  };

  const login = async (credentials) => {
    const { data } = await request('POST', '/api/auth/login', { body: credentials });
    return data.token;
  };

  try {
    await mongoose.connect(uri);
    const fixtures = await seedFixtures();
    await waitUntilHealthy(baseUrl, child, () => output);
    return { baseUrl, fixtures, request, login, stop };
  } catch (error) {
    await stop();
    throw error;
  }
}
