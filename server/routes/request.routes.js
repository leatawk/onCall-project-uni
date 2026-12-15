import { Router } from 'express';
import * as c from '../controllers/request.controller.js';
import { validate } from '../middleware/validation.middleware.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';
import { createRequestValidator } from '../validators/request.validator.js';
import { idParamValidator } from '../validators/location.validator.js';

const router = Router();
router.use(requireAuth, requireRole('customer'));
router.post('/', validate(createRequestValidator), c.create);
router.get('/', c.listMine);
router.get('/:id', validate(idParamValidator, 'params'), c.getOne);
export default router;
