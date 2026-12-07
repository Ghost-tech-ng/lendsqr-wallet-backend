import { Request, Response, NextFunction } from 'express';
import jwt, { JwtPayload } from 'jsonwebtoken';
import { AppError, forbidden, unauthorized } from '../errors/app-error';
import { AuthUser } from '../types';

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export const authenticate = (req: Request, _res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(unauthorized('Authentication required'));
  }

  try {
    const decoded = jwt.verify(authHeader.slice('Bearer '.length), process.env.JWT_SECRET as string) as JwtPayload;
    req.user = { id: String(decoded.id), email: String(decoded.email) };
    return next();
  } catch {
    return next(unauthorized('Invalid or expired token'));
  }
};

export const requireUser = (req: Request): AuthUser => {
  if (!req.user) {
    throw unauthorized('Authentication required');
  }
  return req.user;
};

// Adjutor Karma lookup: 200 means the identity is on the blacklist, 404 means it is not.
// Anything else (outage, bad key) fails closed so a flagged user can never slip through.
export const validateKarmaList = async (req: Request, _res: Response, next: NextFunction) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!email) {
    return next();
  }

  try {
    const response = await fetch(
      `${process.env.KARMA_API_URL}/verification/karma/${encodeURIComponent(email)}`,
      { headers: { Authorization: `Bearer ${process.env.KARMA_API_KEY}` } },
    );

    if (response.status === 404) {
      return next();
    }
    if (response.ok) {
      return next(forbidden('User is blacklisted'));
    }
    return next(new AppError(503, 'Unable to verify user, try again later'));
  } catch {
    return next(new AppError(503, 'Unable to verify user, try again later'));
  }
};
