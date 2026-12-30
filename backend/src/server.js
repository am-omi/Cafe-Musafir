import http from 'node:http';
import { createApp } from './app.js';
import { connectDatabase } from './config/database.js';
import env from './config/env.js';
import { createSocketServer } from './sockets/index.js';

const server = http.createServer(createApp());
createSocketServer(server);

try {
  await connectDatabase();
  server.listen(env.port, () => console.log(`Cafe Musafir API listening on port ${env.port}`));
} catch (error) {
  console.error('MongoDB connection failed:', error.message);
  process.exit(1);
}
