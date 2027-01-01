import 'dotenv/config';

const isProduction = process.env.NODE_ENV === 'production';

if (!process.env.MONGODB_URI) {
  throw new Error('MONGODB_URI must be set in backend/.env before starting the API.');
}

if (isProduction && !process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET must be set in production.');
}

const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';

const env = {
  isProduction,
  port: process.env.PORT || 5000,
  mongoUri: process.env.MONGODB_URI,
  jwtSecret: process.env.JWT_SECRET || 'development-only-secret-change-me',
  clientUrl,
  publicClientUrl: process.env.PUBLIC_CLIENT_URL || clientUrl
};

export default env;
