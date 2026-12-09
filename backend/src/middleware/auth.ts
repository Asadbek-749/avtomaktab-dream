import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../prisma';

export interface AuthRequest extends Request {
  user?: {
    id: string;
    role: string;
    branchId?: string | null;
  };
}

export const protect = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Not authorized, no token' });
  }

  let decoded: any;
  try {
    const secret = process.env.JWT_SECRET;
    if (!secret) throw new Error('JWT_SECRET is not defined');
    decoded = jwt.verify(header.slice(7), secret, { algorithms: ['HS256'] });
  } catch {
    return res.status(401).json({ message: 'Not authorized, token failed' });
  }

  try {
    // Token ichidagi eski rol/filialga emas, bazadagi joriy holatga tayanamiz:
    // bloklangan, arxivlangan yoki roli o'zgargan xodim darhol cheklanadi.
    const user = await prisma.user.findUnique({
      where: { id: String(decoded?.id || '') },
      select: { id: true, role: true, branchId: true, isActive: true, isDeleted: true },
    });
    if (!user || !user.isActive || user.isDeleted) {
      return res.status(401).json({ message: 'Not authorized, account inactive' });
    }
    req.user = { id: user.id, role: user.role, branchId: user.branchId };
    next();
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
};

export const authorize = (...roles: string[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Not authorized for this role' });
    }
    next();
  };
};
