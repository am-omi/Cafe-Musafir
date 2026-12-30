import jwt from 'jsonwebtoken';
import env from '../config/env.js';

const SESSION_LENGTH = '12h';

export const signToken = (identity) => jwt.sign(identity, env.jwtSecret, { expiresIn: SESSION_LENGTH });

export const verifyToken = (token) => jwt.verify(token, env.jwtSecret);
