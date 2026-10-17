import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';

export const auth_cookie = 'token';

declare global {
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

export function createSessionToken(userId: string): string {
  return jwt.sign({ userId }, config.jwtSecret, { expiresIn: '7d' });
}

// Reads Jwt from http cookie
export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const token = req.cookies?.[auth_cookie];
  if (!token) {
    res.status(401).json({ message: 'Not logged in' });
    return;
  }

  try {
    const payload = jwt.verify(token, config.jwtSecret) as { userId: string };
    req.userId = payload.userId;
    next();
  } catch {
    res.status(401).json({ message: 'Session expired, please log in again' });
  }
}
