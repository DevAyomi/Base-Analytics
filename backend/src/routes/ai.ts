import { Router, Request, Response } from 'express';
import { explainPortfolio } from '../services/aiService';
import { authMiddleware } from '../middleware/auth';

const router = Router();

router.post('/explain', authMiddleware, async (req: Request, res: Response) => {
  const { portfolioData } = req.body;
  
  if (!portfolioData) {
    res.status(400).json({ error: 'Portfolio data is required' });
    return;
  }

  try {
    const explanation = await explainPortfolio(portfolioData);
    res.json({ explanation });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
