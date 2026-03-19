import { Router } from 'express';
import { getPortfolio } from '../controllers/portfolioController';
import { authMiddleware } from '../middleware/auth';

const router = Router();

router.get('/:address', authMiddleware, getPortfolio);

export default router;
