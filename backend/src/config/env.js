import 'dotenv/config';

const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';

const env = {
  isProduction: process.env.NODE_ENV === 'production',
  port: process.env.PORT || 5000,
  mongoUri: process.env.MONGODB_URI,
  jwtSecret: process.env.JWT_SECRET || 'development-only-secret-change-me',
  clientUrl,
  publicClientUrl: process.env.PUBLIC_CLIENT_URL || clientUrl
};

export default env;
