import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import cors from 'cors';
import portfolioRoutes from './routes/portfolio';
import authRoutes from './routes/auth';
import aiRoutes from './routes/ai';
import { initDb } from './db';

const app = express();
const PORT = process.env.PORT || 3001;

// Initialize Database
initDb();

// Middlewares
app.use(require('cors')()); 
app.use(express.json());

// Request Logger
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  next();
});

// Routes
app.use('/api/portfolio', portfolioRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/ai', aiRoutes);

app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

app.listen(PORT, () => {
  console.log(`Base DeFi Backend running on port ${PORT}`);
});
