import { Router } from 'express';
import adminRoutes from './adminRoutes.js';
import ownerRoutes from './ownerRoutes.js';
import publicRoutes from './publicRoutes.js';

const router = Router();

router.use(publicRoutes);
router.use('/owner', ownerRoutes);
router.use(adminRoutes);

export default router;
