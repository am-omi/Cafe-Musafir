import { Owner } from '../models/index.js';

export const listOwners = () => Owner.find().sort({ code: 1 });
