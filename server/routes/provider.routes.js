import { Router } from 'express';
import * as c from '../controllers/provider.controller.js';
import * as areas from '../controllers/serviceArea.controller.js';
import { validate } from '../middleware/validation.middleware.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';
import { searchQueryValidator, profileQueryValidator } from '../validators/provider.validator.js';
import { idParamValidator, serviceAreaValidator } from '../validators/location.validator.js';

const router = Router();
router.get('/search', validate(searchQueryValidator, 'query'), c.search);
router.get('/featured', c.featured);

// The logged-in provider's own coverage areas (declared before /:id)
const own = [requireAuth, requireRole('provider')];
router.get('/me/service-areas', ...own, areas.list);
router.post('/me/service-areas', ...own, validate(serviceAreaValidator), areas.create);
router.put('/me/service-areas/:id', ...own, validate(idParamValidator, 'params'), validate(serviceAreaValidator), areas.update);
router.delete('/me/service-areas/:id', ...own, validate(idParamValidator, 'params'), areas.remove);

router.get('/:id', validate(idParamValidator, 'params'), validate(profileQueryValidator, 'query'), c.profile);
export default router;
