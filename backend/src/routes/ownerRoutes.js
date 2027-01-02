import { Router } from 'express';
import * as ownerController from '../controllers/ownerController.js';
import { requireOwner } from '../middleware/auth.js';

const router = Router();

router.use(requireOwner);
router.get('/dashboard', ownerController.getDashboard);
router.get('/reports', ownerController.getReport);
router.get('/products', ownerController.listProducts);
router.patch('/orders/:orderId/items/:productId/status', ownerController.updateItemStatus);
router.post('/orders/:orderId/notes', ownerController.addOrderNote);
router.patch('/products/:productId/active', ownerController.setProductActive);

export default router;
