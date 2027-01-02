import { Router } from 'express';
import * as orderController from '../controllers/orderController.js';
import * as ownerController from '../controllers/ownerController.js';
import * as productController from '../controllers/productController.js';
import * as reportController from '../controllers/reportController.js';
import * as reviewController from '../controllers/reviewController.js';
import * as tableController from '../controllers/tableController.js';
import { requireAdmin } from '../middleware/auth.js';

const router = Router();

// Only these paths are guarded, so public routes sharing a prefix stay open.
router.use(['/admin', '/owners', '/tables', '/review'], requireAdmin);

router.get('/admin/dashboard', reportController.getDashboard);
router.get('/admin/reports', reportController.getReport);
router.get('/admin/business-day', reportController.getBusinessDay);
router.post('/admin/business-day/close', reportController.closeBusinessDay);

router.get('/admin/orders', orderController.listOrders);
router.get('/admin/proxy-orders', orderController.listProxyOrders);
router.post('/admin/proxy-orders', orderController.createProxyOrder);
router.post('/admin/orders/:id/items', orderController.addItems);
router.post('/admin/orders/:id/notes', orderController.addAdminNote);
router.patch('/admin/orders/:id/items/:productId/cancel', orderController.cancelItem);
router.post('/admin/orders/:id/payment', orderController.recordPayment);
router.post('/admin/orders/:id/mark-paid', orderController.markOrderPaid);
router.post('/admin/orders/:id/notify', orderController.notifyCustomer);

router.get('/admin/menu/category-order', productController.getCategoryOrder);
router.put('/admin/menu/category-order', productController.updateCategoryOrder);
router.get('/admin/products', productController.listAllProducts);
router.post('/products', requireAdmin, productController.createProduct);
router.patch('/products/:id', requireAdmin, productController.updateProduct);
router.delete('/products/:id', requireAdmin, productController.deleteProduct);

router.get('/admin/reviews', reviewController.listReviews);
router.patch('/admin/reviews/:id/status', reviewController.moderateReview);
router.get('/review', reviewController.getSettings);
router.put('/review', reviewController.updateSettings);
router.get('/review/qr', reviewController.downloadExternalReviewQr);
router.get('/review/feedback-qr', reviewController.downloadFeedbackQr);

router.get('/owners', ownerController.listOwners);

router.get('/tables', tableController.listTables);
router.post('/tables', tableController.createTable);
router.patch('/tables/:id', tableController.updateTable);
router.delete('/tables/:id', tableController.deleteTable);
router.get('/tables/:id/qr', tableController.downloadTableQr);

export default router;
