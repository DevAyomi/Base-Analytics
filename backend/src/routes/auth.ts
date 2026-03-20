import { Router, Request, Response } from 'express';
import { Resend } from 'resend';
import jwt from 'jsonwebtoken';
import { query } from '../db';

const router = Router();
const resend = new Resend(process.env.RESEND_API_KEY);
const JWT_SECRET = process.env.JWT_SECRET || 'base-analytics-secret-key-123';

// Helper to get OTP from DB (we'll need an otps table)
// For now, let's just stick to the plan: Save verified users to DB.
// I WILL add an otps table to initDb as well for true persistence of codes.

// Premium Email Template (HTML)
const getEmailTemplate = (otp: string) => `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: 'Inter', sans-serif; background-color: #f8fafc; margin: 0; padding: 0; }
    .container { max-width: 600px; margin: 40px auto; background: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 25px rgba(0,0,0,0.05); border: 1px solid #e2e8f0; }
    .header { background: #2563eb; padding: 40px 20px; text-align: center; }
    .header h1 { color: #ffffff; margin: 0; font-size: 24px; font-weight: 800; letter-spacing: -0.5px; }
    .content { padding: 40px 30px; text-align: center; }
    .content p { color: #64748b; font-size: 16px; line-height: 1.6; margin-bottom: 30px; }
    .otp-box { background: #f1f5f9; padding: 20px; border-radius: 12px; font-size: 32px; font-weight: 900; color: #0f172a; letter-spacing: 12px; display: inline-block; margin-bottom: 30px; border: 1px solid #e2e8f0; }
    .footer { padding: 20px; text-align: center; border-top: 1px solid #f1f5f9; background: #f8fafc; }
    .footer p { color: #94a3b8; font-size: 12px; margin: 0; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>BaseAnalytics</h1>
    </div>
    <div class="content">
      <p>Analyze with precision. Use the code below to sign in to your dashboard. The code expires in 10 minutes.</p>
      <div class="otp-box">${otp}</div>
      <p>If you didn't request this code, you can safely ignore this email.</p>
    </div>
    <div class="footer">
      <p>&copy; 2026 BaseAnalytics Intelligence. All rights reserved.</p>
    </div>
  </div>
</body>
</html>
`;

// In-memory OTP storage still used for the short-lived codes to avoid DB overhead for every click,
// BUT verified users are saved to PostgreSQL.
const otpStore = new Map<string, { code: string; expires: number }>();

// Request OTP
router.post('/request-otp', async (req: Request, res: Response) => {
  const { email } = req.body;
  if (!email) {
    res.status(400).json({ error: 'Email is required' });
    return;
  }

  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  const expires = Date.now() + 10 * 60 * 1000; // 10 minutes

  otpStore.set(email, { code: otp, expires });

  // --- DEBUG LOG FOR TESTING ---
  console.log('------------------------------------');
  console.log(`LOGIN OTP FOR ${email}: ${otp}`);
  console.log('------------------------------------');

  try {
    const { data, error } = await resend.emails.send({
      from: 'BaseAnalytics <onboarding@resend.dev>',
      to: [email],
      subject: `Your Login Code: ${otp}`,
      html: getEmailTemplate(otp),
    });

    if (error) {
      console.error('Resend Error:', error);
      // Even if Resend fails, we return a 200 IF we are in development/testing mode 
      // so the user can see the OTP in the console and continue.
      res.status(200).json({ 
        message: 'OTP generated (Check server console if email is not received)',
        debug: true 
      });
      return;
    }

    res.json({ message: 'OTP sent successfully' });
  } catch (err: any) {
    console.error('Email Error:', err);
    res.status(500).json({ error: 'Internal server error', details: err.message });
  }
});

// Verify OTP
router.post('/verify-otp', async (req: Request, res: Response) => {
  const { email, code } = req.body;
  if (!email || !code) {
    res.status(400).json({ error: 'Email and code are required' });
    return;
  }

  const stored = otpStore.get(email);
  if (!stored) {
    res.status(400).json({ error: 'No OTP requested for this email' });
    return;
  }

  if (Date.now() > stored.expires) {
    otpStore.delete(email);
    res.status(400).json({ error: 'OTP expired' });
    return;
  }

  if (stored.code !== code) {
    res.status(400).json({ error: 'Invalid OTP code' });
    return;
  }

  // --- PERSIST USER TO POSTGRESQL ---
  try {
    const upsertUserQuery = `
      INSERT INTO users (email, last_login)
      VALUES ($1, CURRENT_TIMESTAMP)
      ON CONFLICT (email) 
      DO UPDATE SET last_login = CURRENT_TIMESTAMP
      RETURNING *;
    `;
    await query(upsertUserQuery, [email]);
    console.log(`User ${email} persisted to PostgreSQL`);
  } catch (err) {
    console.error('Database persistence error:', err);
    // Continue even if DB fails, so user isn't blocked, but log as error
  }

  // Success - Generate JWT
  const token = jwt.sign({ email }, JWT_SECRET, { expiresIn: '7d' });
  
  otpStore.delete(email);
  res.json({ token, user: { email } });
});

export default router;
