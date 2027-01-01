import { Router } from 'express';
import * as ownerController from '../controllers/ownerController.js';
import { requireOwner } from '../middleware/auth.js';

const router = Router();

router.use(requireOwner);
router.get('/dashboard', ownerController.getDashboard);
router.get('/reports', ownerController.getReport);
router.patch('/orders/:orderId/items/:productId/status', ownerController.updateItemStatus);

export default router;
