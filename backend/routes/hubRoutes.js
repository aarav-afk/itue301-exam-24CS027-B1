import { Router } from 'express';
import { listHubs, toggleHubOperational } from '../controllers/hubController.js';
import authGuard from '../middleware/authGuard.js';
import authorize from '../middleware/authorize.js';

const router = Router();
router.get('/', listHubs);
router.patch('/:id', authGuard, authorize('agent'), toggleHubOperational);

export default router;
