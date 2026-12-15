// Mounts every feature router under /api.
import { Router } from 'express';
import healthRoutes from './health.routes.js';
import authRoutes from './auth.routes.js';
import serviceRoutes from './service.routes.js';
import providerRoutes from './provider.routes.js';
import requestRoutes from './request.routes.js';
import { geocodeRouter, addressRouter } from './location.routes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/catalogue', serviceRoutes);
router.use('/providers', providerRoutes);
router.use('/geocode', geocodeRouter);
router.use('/addresses', addressRouter);
router.use('/requests', requestRoutes);

export default router;
