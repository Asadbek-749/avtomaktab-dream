import { Response } from 'express';
import { z, ZodTypeAny } from 'zod';

export type AuthUser = { id: string; role: string; branchId?: string | null };

export const isSuper = (u: AuthUser) => u.role === 'superadmin';

/**
 * Filial bo'yicha filtr. Filiali yo'q (null/undefined) oddiy foydalanuvchi
 * hech narsani ko'rmasligi uchun mavjud bo'lmagan qiymat qo'yiladi —
 * aks holda Prisma `undefined` filtrni e'tiborsiz qoldirib, hammasini qaytaradi.
 */
export const branchFilter = (u: AuthUser) => (isSuper(u) ? {} : { branchId: u.branchId || '__no_branch__' });

/** Foydalanuvchi shu filial ma'lumotiga tegishi mumkinmi */
export const canAccessBranch = (u: AuthUser, branchId?: string | null) =>
  isSuper(u) || (!!branchId && !!u.branchId && branchId === u.branchId);

/** Yozish uchun filialni aniqlaydi: superadmin tanlaydi, qolganlar faqat o'z filiali */
export const resolveBranch = (u: AuthUser, requested?: string | null) =>
  isSuper(u) ? requested || null : u.branchId || null;

/** Body'ni sxema bo'yicha tekshiradi; xato bo'lsa 400 qaytarib, null beradi */
export const parseBody = <T extends ZodTypeAny>(schema: T, body: unknown, res: Response): z.infer<T> | null => {
  const r = schema.safeParse(body ?? {});
  if (!r.success) {
    res.status(400).json({
      message: "Noto'g'ri ma'lumot",
      errors: r.error.issues.map(i => ({ field: i.path.join('.'), message: i.message })),
    });
    return null;
  }
  return r.data;
};

export const forbid = (res: Response) => res.status(403).json({ message: "Bu amal uchun ruxsat yo'q" });
export const notFound = (res: Response, what = "Ma'lumot") => res.status(404).json({ message: `${what} topilmadi` });

/* ---------- Umumiy sxema bo'laklari ---------- */
const emptyToNull = (v: unknown) => (v === '' ? null : v);
export const id = z.string().trim().min(1).max(64);
export const optId = z.preprocess(emptyToNull, id.nullable().optional());
export const str = (max = 200) => z.string().trim().max(max);
export const optStr = (max = 200) => z.preprocess(emptyToNull, z.string().trim().max(max).nullable().optional());
export const money = z.coerce.number().finite().min(0).max(1e12);
export const posMoney = z.coerce.number().finite().positive().max(1e12);
export const dateLike = z.union([z.string().min(1), z.date()]).refine(v => !Number.isNaN(new Date(v).getTime()), "Sana noto'g'ri");
export const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Vaqt HH:MM formatida bo'lishi kerak");
export const ROLES = ['superadmin', 'admin', 'teacher', 'instructor'] as const;
