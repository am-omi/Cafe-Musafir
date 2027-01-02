import { Router } from 'express';
import * as authController from '../controllers/authController.js';
import * as orderController from '../controllers/orderController.js';
import * as productController from '../controllers/productController.js';
import * as reviewController from '../controllers/reviewController.js';
import { loginLimiter, reviewSubmissionLimiter } from '../middleware/rateLimits.js';

const router = Router();

router.get('/health', (_req, res) => res.json({ ok: true, service: 'Cafe Musafir API' }));
router.post('/auth/login', loginLimiter, authController.login);

router.get('/menu/:qrIdentifier', productController.getMenu);
router.get('/products', productController.listActiveProducts);

router.post('/orders', orderController.placeOrder);
router.get('/orders/current', orderController.getCurrentOrder);
router.post('/orders/current/notes', orderController.addCustomerNote);
router.get('/orders/:customerReference', orderController.getOrder);
router.get('/orders/:customerReference/token.png', orderController.downloadOrderToken);

router.get('/reviews', reviewController.listPublicReviews);
router.post('/reviews', reviewSubmissionLimiter, reviewController.submitReview);

export default router;
