import { type NextFunction, type Request, type Response } from 'express';
import { type DecodedIdToken } from 'firebase-admin/auth';
import { getOrCreateUser } from '../db/users.ts';
import { adminAuth } from '../lib/firebase-admin.ts';

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
}

function getAllowedAdminEmails(): Set<string> | null {
  const raw = process.env.ADMIN_EMAILS?.trim();
  if (!raw) return null;
  const list = raw
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
  return list.length > 0 ? new Set(list) : null;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Missing token' });
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({ error: 'Unauthorized: Missing token' });
  }

  try {
    const decodedToken = await adminAuth.verifyIdToken(token);

    const allowedEmails = getAllowedAdminEmails();
    if (allowedEmails) {
      const email = decodedToken.email?.trim().toLowerCase() || '';
      if (!decodedToken.email_verified || !allowedEmails.has(email)) {
        return res
          .status(403)
          .json({ error: 'Forbidden: This account is not authorized for admin access.' });
      }
    }

    req.user = decodedToken;
    await getOrCreateUser(decodedToken.uid, decodedToken.email || 'admin');
    next();
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    return res.status(401).json({ error: 'Unauthorized: Invalid token' });
  }
};
