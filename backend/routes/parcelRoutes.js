import { Router } from 'express';
import {
  cancelParcel,
  createParcel,
  getAllParcels,
  getMyParcels,
  updateParcelStatus,
} from '../controllers/parcelController.js';
import authGuard from '../middleware/authGuard.js';
import authorize from '../middleware/authorize.js';
import validateParcel from '../middleware/validateParcel.js';

const router = Router();
router.use(authGuard);
router.get('/my', authorize('customer'), getMyParcels);
router.get('/', authorize('agent'), getAllParcels);
router.post('/', authorize('customer'), validateParcel, createParcel);
router.patch('/:id/cancel', authorize('customer'), cancelParcel);
router.patch('/:id/status', authorize('agent'), updateParcelStatus);

export default router;
