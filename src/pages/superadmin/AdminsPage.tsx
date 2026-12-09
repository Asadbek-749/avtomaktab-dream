import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion, AnimatePresence } from 'framer-motion';
import { IconPlus, IconSearch, IconDots, IconEye, IconEyeOff, IconX } from '@tabler/icons-react';
import { useUserStore } from '../../store/userStore';
import { useBranchStore } from '../../store/branchStore';
import type { Role, User } from '../../types';
import { Button, cn } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { initials } from '../../components/layout/navConfig';

type RoleFilter = 'all' | 'admin' | 'teacher' | 'instructor';
type StatusFilter = 'active' | 'blocked' | 'all';
const PER_PAGE = 10;

const ROLE: Record<Role, [string, string]> = {
  superadmin: ['Superadmin', 'bg-accent/10 text-accent'],
  admin: ['Admin', 'bg-[#FEF0C7] text-[#93370D]'],
  teacher: ["O'qituvchi", 'bg-accent/10 text-accent'],
  instructor: ['Instruktor', 'bg-[#F4F3FF] text-[#5925DC]'],
};
const ROLE_ORDER: Record<Role, number> = { superadmin: 0, admin: 1, teacher: 2, instructor: 3 };

const selectCls = 'h-11 md:h-10 w-full rounded-[10px] border border-border bg-bg-card px-3 text-base md:text-sm text-text-primary focus:outline-none focus:border-accent';

export const AdminsPage = () => {
  const { users, fetchUsers, addUser, updateUser, deleteUser, toggleUserStatus } = useUserStore();
  const { branches, fetchBranches } = useBranchStore();
  const navigate = useNavigate();

  const [role, setRole] = useState<RoleFilter>('all');
  const [status, setStatus] = useState<StatusFilter>('active');
  const [branchId, setBranchId] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [menu, setMenu] = useState<string | null>(null); // desktop dropdown
  const [sheet, setSheet] = useState<User | null>(null); // mobil bottom sheet
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [toArchive, setToArchive] = useState<User | null>(null);

  useEffect(() => { fetchUsers(); fetchBranches(); }, [fetchUsers, fetchBranches]);
  useEffect(() => { setPage(1); }, [role, status, branchId, query]);
  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [menu]);

  const liveBranches = branches.filter(b => !b.isDeleted);
  const branchName = (id?: string) => branches.find(b => b.id === id)?.name || '—';
  const staff = useMemo(() => users.filter(u => u.role !== 'superadmin' && !u.isDeleted), [users]);

  const base = staff.filter(u =>
    (status === 'all' || (status === 'active' ? u.isActive : !u.isActive)) &&
    (!branchId || u.branchId === branchId) &&
    (!query.trim() || `${u.name} ${u.login} ${u.phone}`.toLowerCase().includes(query.trim().toLowerCase())),
  );
  const counts: Record<RoleFilter, number> = {
    all: base.length,
    admin: base.filter(u => u.role === 'admin').length,
    teacher: base.filter(u => u.role === 'teacher').length,
    instructor: base.filter(u => u.role === 'instructor').length,
  };
  const rows = base
    .filter(u => role === 'all' || u.role === role)
    .sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role] || a.name.localeCompare(b.name));
  const pages = Math.max(1, Math.ceil(rows.length / PER_PAGE));
  const shown = rows.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  /* ---------- forma ---------- */
  const schema = z.object({
    name: z.string().min(3, "Ism kamida 3 ta harfdan iborat bo'lishi kerak"),
    login: z.string().min(3, "Login kamida 3 ta belgi bo'lishi kerak"),
    phone: z.string().min(9, 'Telefon raqam xato'),
    password: editing ? z.string().optional().or(z.literal('')) : z.string().min(6, "Parol kamida 6 ta belgi bo'lishi kerak"),
    role: z.enum(['admin', 'teacher'] as const),
    branchId: z.string().min(1, 'Filial tanlang'),
  });
  type FormData = z.infer<typeof schema>;
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { role: 'admin' },
  });

  const openAdd = () => {
    setEditing(null); setShowPassword(false);
    reset({ name: '', login: '', phone: '', password: '', role: 'admin', branchId: branchId || '' });
    setModalOpen(true);
  };
  const openEdit = (u: User) => {
    setSheet(null); setMenu(null);
    if (u.role === 'instructor') { navigate(`/superadmin/instructors/${u.id}`); return; }
    setEditing(u); setShowPassword(false);
    reset({ name: u.name, login: u.login, phone: u.phone, password: '', role: u.role as 'admin' | 'teacher', branchId: u.branchId || '' });
    setModalOpen(true);
  };
  const onSubmit = async (data: FormData) => {
    const payload: Partial<User> & { password?: string } = { name: data.name, login: data.login, phone: data.phone, role: data.role as Role, branchId: data.branchId };
    if (data.password) payload.password = data.password;
    try {
      if (editing) await updateUser(editing.id, payload);
      else await addUser({ ...payload, isActive: true } as never);
      setModalOpen(false); setEditing(null); reset();
    } catch { /* xato store ichida ko'rsatiladi */ }
  };

  const toggle = (u: User) => { setSheet(null); setMenu(null); toggleUserStatus(u.id); };
  const askArchive = (u: User) => { setSheet(null); setMenu(null); setToArchive(u); };

  const chips: [RoleFilter, string][] = [['all', 'Hammasi'], ['admin', 'Adminlar'], ['teacher', "O'qituvchilar"], ['instructor', 'Instruktorlar']];
  const branchCount = new Set(staff.map(u => u.branchId).filter(Boolean)).size;

  return (
    <div className="flex flex-col gap-4 md:gap-5">
      {/* sarlavha */}
      <div className="flex justify-between items-start md:items-end gap-3 rise">
        <div className="min-w-0">
          <h1 className="font-display text-[26px] md:text-[28px] font-extrabold text-text-primary tracking-tight leading-tight">Xodimlar</h1>
          <p className="text-sm md:text-[15px] text-text-secondary mt-0.5 md:mt-1">
            <span className="md:hidden">{staff.length} kishi · {branchCount} filial</span>
            <span className="hidden md:inline">Adminlar, o'qituvchilar va instruktorlar — barcha filiallar</span>
          </p>
        </div>
        <button onClick={() => setFiltersOpen(o => !o)} aria-label="Filtr" aria-expanded={filtersOpen}
          className={cn('md:hidden press w-11 h-11 -mr-2 rounded-xl flex items-center justify-center text-text-primary relative', filtersOpen && 'bg-bg-hover')}>
          {filtersOpen ? <IconX size={22} /> : <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden><path d="M3 5h18M6 12h12M10 19h4" /></svg>}
          {(branchId || status !== 'active') && !filtersOpen && <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-accent" />}
        </button>
        <Button className="hidden md:inline-flex gap-2" onClick={openAdd}><IconPlus size={18} /> Xodim qo'shish</Button>
      </div>

      {/* mobil qidiruv */}
      <div className="md:hidden relative fade">
        <IconSearch size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
        <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Ism yoki login"
          className="w-full h-11 pl-10 pr-3 rounded-xl bg-bg-hover/80 border border-transparent text-base text-text-primary focus:outline-none focus:border-accent focus:bg-bg-card" />
      </div>
      <AnimatePresence initial={false}>
        {filtersOpen && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="md:hidden overflow-hidden">
            <div className="grid grid-cols-2 gap-2">
              <select aria-label="Filial" value={branchId} onChange={e => setBranchId(e.target.value)} className={selectCls}>
                <option value="">Barcha filiallar</option>
                {liveBranches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
              <select aria-label="Holat" value={status} onChange={e => setStatus(e.target.value as StatusFilter)} className={selectCls}>
                <option value="active">Faol</option><option value="blocked">Bloklangan</option><option value="all">Hammasi</option>
              </select>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* chiplar + desktop filtrlar */}
      <div className="flex gap-2 items-center overflow-x-auto -mx-4 px-4 md:mx-0 md:px-0 no-scrollbar md:flex-wrap fade">
        {chips.map(([k, label]) => (
          <button key={k} aria-pressed={role === k} onClick={() => setRole(k)}
            className={cn('press flex-none h-[38px] md:h-10 px-3.5 rounded-full text-sm flex items-center gap-1.5 whitespace-nowrap border transition-colors',
              role === k
                ? 'font-semibold bg-text-primary text-bg-card border-text-primary md:bg-accent/10 md:text-accent md:border-accent'
                : 'font-semibold md:font-medium bg-bg-card text-text-primary border-border hover:bg-bg-hover')}>
            {label}<span className="text-xs font-bold opacity-70">{counts[k]}</span>
          </button>
        ))}
        <div className="hidden md:block flex-1" />
        <div className="hidden md:flex gap-2 items-center">
          <div className="relative">
            <IconSearch size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
            <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Ism, login, telefon"
              className="h-10 w-56 pl-9 pr-3 rounded-[10px] border border-border bg-bg-card text-sm text-text-primary focus:outline-none focus:border-accent" />
          </div>
          <select aria-label="Filial" value={branchId} onChange={e => setBranchId(e.target.value)} className={cn(selectCls, 'w-auto')}>
            <option value="">Filial: hammasi</option>
            {liveBranches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          <select aria-label="Holat" value={status} onChange={e => setStatus(e.target.value as StatusFilter)} className={cn(selectCls, 'w-auto')}>
            <option value="active">Holat: faol</option><option value="blocked">Holat: bloklangan</option><option value="all">Holat: hammasi</option>
          </select>
        </div>
      </div>

      {/* mobil ro'yxat */}
      <div className="md:hidden bg-bg-card rounded-[18px] px-4 rise">
        {shown.map((u, i) => (
          <div key={u.id} className="flex items-center gap-3 py-3 border-b border-border/60 last:border-b-0 fade" style={{ animationDelay: `${i * 30}ms` }}>
            <span className="w-11 h-11 flex-none rounded-full bg-accent/10 text-accent flex items-center justify-center font-bold text-sm">{initials(u.name)}</span>
            <button onClick={() => setSheet(u)} className="flex-1 min-w-0 text-left">
              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-[15px] text-text-primary truncate">{u.name}</span>
                <span className={cn('w-2 h-2 rounded-full flex-none', u.isActive ? 'bg-success' : 'bg-danger')} />
              </div>
              <div className="text-[13px] text-text-secondary truncate">{ROLE[u.role][0]}{u.isActive ? '' : ' · bloklangan'} · {branchName(u.branchId)}</div>
            </button>
            <button aria-label="Amallar" onClick={() => setSheet(u)} className="press w-11 h-11 -mr-2 rounded-xl flex items-center justify-center text-text-secondary hover:bg-bg-hover">
              <IconDots size={20} />
            </button>
          </div>
        ))}
        {shown.length === 0 && <div className="py-12 text-center text-text-muted font-medium pop">Xodim topilmadi</div>}
      </div>

      {/* desktop jadval */}
      <section className="hidden md:block bg-bg-card border border-border rounded-2xl rise">
        <div className="overflow-x-auto lg:overflow-visible rounded-t-2xl">
          <table className="w-full min-w-[760px] border-collapse text-sm">
            <thead><tr className="bg-bg-hover/60 text-text-secondary text-left text-[13px]">
              <th className="py-3 px-5 font-semibold">Xodim</th><th className="p-3 font-semibold">Lavozim</th>
              <th className="p-3 font-semibold">Filial</th><th className="p-3 font-semibold">Telefon</th>
              <th className="p-3 font-semibold">Holat</th><th className="py-3 px-5 w-[60px]"><span className="sr-only">Amallar</span></th>
            </tr></thead>
            <tbody className="stagger">
              {shown.map(u => (
                <tr key={u.id} className="border-t border-border/60 hover:bg-bg-hover/40 transition-colors">
                  <td className="py-3 px-5"><div className="flex items-center gap-2.5">
                    <span className="w-9 h-9 rounded-full bg-accent/10 text-accent font-bold text-[13px] flex items-center justify-center flex-none">{initials(u.name)}</span>
                    <div className="min-w-0"><div className="font-semibold text-text-primary truncate">{u.name}</div><div className="text-[13px] text-text-secondary">{u.login}</div></div>
                  </div></td>
                  <td className="p-3"><span className={cn('px-2.5 py-[3px] rounded-full text-[13px] font-semibold', ROLE[u.role][1])}>{ROLE[u.role][0]}</span></td>
                  <td className="p-3 text-text-primary">{branchName(u.branchId)}</td>
                  <td className="p-3 text-text-primary tabular-nums">{u.phone ? <a href={`tel:${u.phone}`} className="hover:text-accent">{u.phone}</a> : '—'}</td>
                  <td className="p-3"><span className={cn('inline-flex items-center gap-1.5 text-[13px] font-medium', u.isActive ? 'text-success' : 'text-danger')}>
                    <span className={cn('w-2 h-2 rounded-full', u.isActive ? 'bg-success' : 'bg-danger')} />{u.isActive ? 'Faol' : 'Bloklangan'}</span></td>
                  <td className="py-3 px-5 relative">
                    <button aria-label="Xodim amallari" aria-expanded={menu === u.id}
                      onClick={e => { e.stopPropagation(); setMenu(m => (m === u.id ? null : u.id)); }}
                      className={cn('press w-10 h-10 rounded-lg flex items-center justify-center text-text-secondary hover:bg-bg-hover', menu === u.id && 'bg-bg-hover')}>
                      <IconDots size={18} />
                    </button>
                    <AnimatePresence>
                      {menu === u.id && (
                        <RowMenu onClick={e => e.stopPropagation()}
                          items={[
                            { label: u.role === 'instructor' ? 'Profilni ochish' : 'Tahrirlash', onClick: () => openEdit(u) },
                            ...(u.role !== 'instructor' ? [{ label: 'Parolni tiklash', onClick: () => openEdit(u) }] : []),
                            { label: u.isActive ? 'Bloklash' : 'Blokdan chiqarish', onClick: () => toggle(u) },
                            { divider: true },
                            { label: "Arxivga o'tkazish…", danger: true, onClick: () => askArchive(u) },
                          ]} />
                      )}
                    </AnimatePresence>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {shown.length === 0 && <div className="py-14 text-center text-text-muted font-medium pop">Xodim topilmadi</div>}
        </div>
        <div className="px-5 py-3.5 border-t border-border/60 flex justify-between items-center text-sm text-text-secondary flex-wrap gap-3">
          <span>{rows.length} ta xodimdan {rows.length ? `${(page - 1) * PER_PAGE + 1}–${Math.min(page * PER_PAGE, rows.length)}` : 0}</span>
          <div className="flex gap-1.5">
            <button disabled={page <= 1} onClick={() => setPage(p => p - 1)} className="press h-9 px-3 rounded-lg border border-border bg-bg-card text-text-primary disabled:opacity-40">Oldingi</button>
            <button disabled={page >= pages} onClick={() => setPage(p => p + 1)} className="press h-9 px-3 rounded-lg border border-border bg-bg-card text-text-primary disabled:opacity-40">Keyingi</button>
          </div>
        </div>
      </section>

      {/* mobil sahifalash */}
      {pages > 1 && (
        <div className="md:hidden flex justify-between items-center text-sm text-text-secondary">
          <button disabled={page <= 1} onClick={() => setPage(p => p - 1)} className="press h-11 px-4 rounded-xl border border-border bg-bg-card text-text-primary font-semibold disabled:opacity-40">Oldingi</button>
          <span className="tabular-nums">{page} / {pages}</span>
          <button disabled={page >= pages} onClick={() => setPage(p => p + 1)} className="press h-11 px-4 rounded-xl border border-border bg-bg-card text-text-primary font-semibold disabled:opacity-40">Keyingi</button>
        </div>
      )}

      {/* FAB */}
      <button onClick={openAdd} className="md:hidden press fixed right-4 bottom-[88px] z-30 h-[52px] pl-4 pr-5 rounded-2xl bg-accent text-white font-bold text-[15px] flex items-center gap-2 shadow-[0_8px_20px_rgba(29,78,216,.35)] pop">
        <IconPlus size={20} stroke={2.4} /> Xodim
      </button>

      {/* mobil bottom sheet */}
      {createPortal(
        <AnimatePresence>
          {sheet && (
            <div className="md:hidden fixed inset-0 z-50 flex flex-col justify-end">
              <motion.button aria-label="Yopish" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                onClick={() => setSheet(null)} className="absolute inset-0 bg-[rgba(16,24,40,.45)]" />
              <motion.div role="dialog" aria-label="Xodim amallari"
                initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', damping: 30, stiffness: 320 }}
                className="relative bg-bg-card rounded-t-3xl px-4 pt-2 pb-7 flex flex-col gap-1">
                <div className="w-10 h-[5px] rounded-full bg-border mx-auto mt-1 mb-3" />
                <div className="flex items-center gap-3 pb-3 border-b border-border/60">
                  <span className="w-11 h-11 flex-none rounded-full bg-accent/10 text-accent flex items-center justify-center font-bold text-sm">{initials(sheet.name)}</span>
                  <div className="min-w-0">
                    <div className="font-bold text-base text-text-primary truncate">{sheet.name}</div>
                    <div className="text-[13px] text-text-secondary truncate">{sheet.login}{sheet.phone ? ` · ${sheet.phone}` : ''}</div>
                  </div>
                </div>
                <SheetBtn onClick={() => openEdit(sheet)}>{sheet.role === 'instructor' ? 'Profilni ochish' : 'Tahrirlash'}</SheetBtn>
                {sheet.role !== 'instructor' && <SheetBtn onClick={() => openEdit(sheet)}>Parolni tiklash</SheetBtn>}
                {sheet.phone && <a href={`tel:${sheet.phone}`} className="h-[52px] flex items-center text-base font-medium text-text-primary">Qo'ng'iroq qilish</a>}
                <SheetBtn onClick={() => toggle(sheet)} className={sheet.isActive ? 'text-[#B54708]' : 'text-success'}>
                  {sheet.isActive ? 'Bloklash' : 'Blokdan chiqarish'}
                </SheetBtn>
                <SheetBtn onClick={() => askArchive(sheet)} className="text-danger font-semibold">Arxivga o'tkazish…</SheetBtn>
                <button onClick={() => setSheet(null)} className="press h-[52px] mt-1.5 border border-border rounded-2xl bg-bg-card text-base font-semibold text-text-primary">Bekor qilish</button>
              </motion.div>
            </div>
          )}
        </AnimatePresence>,
        document.body,
      )}

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Xodimni tahrirlash' : "Xodim qo'shish"} size="md">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input label="Ism" placeholder="Familiya Ism" error={errors.name?.message} {...register('name')} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Login" placeholder="Login" autoComplete="off" error={errors.login?.message} {...register('login')} />
            <div className="relative">
              <Input label={editing ? 'Yangi parol' : 'Parol'} type={showPassword ? 'text' : 'password'} autoComplete="new-password"
                placeholder={editing ? "O'zgartirmaslik uchun bo'sh qoldiring" : 'Kamida 6 ta belgi'} error={errors.password?.message} {...register('password')} />
              <button type="button" aria-label={showPassword ? 'Parolni yashirish' : "Parolni ko'rsatish"} onClick={() => setShowPassword(s => !s)}
                className="absolute right-2 top-[30px] w-9 h-9 flex items-center justify-center text-text-muted hover:text-text-primary">
                {showPassword ? <IconEyeOff size={18} /> : <IconEye size={18} />}
              </button>
            </div>
          </div>
          <Input label="Telefon" type="tel" placeholder="+998901234567" error={errors.phone?.message} {...register('phone')} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-text-primary">Lavozim</span>
              <select className={selectCls} {...register('role')}>
                <option value="admin">Admin</option>
                <option value="teacher">O'qituvchi</option>
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-text-primary">Filial</span>
              <select className={cn(selectCls, errors.branchId && 'border-danger')} {...register('branchId')}>
                <option value="">Filialni tanlang</option>
                {liveBranches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
              {errors.branchId && <span className="text-xs text-danger">{errors.branchId.message}</span>}
            </label>
          </div>
          {!editing && <p className="text-xs text-text-muted">Instruktorlar «Instruktorlar» bo'limidan qo'shiladi (mashina ma'lumotlari bilan).</p>}
          <div className="flex justify-end gap-3 mt-6">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Bekor qilish</Button>
            <Button type="submit" disabled={isSubmitting}>Saqlash</Button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        isOpen={!!toArchive}
        message={`${toArchive?.name ?? 'Xodim'} arxivga o'tkazilsinmi? Uni keyin Arxiv bo'limidan tiklash mumkin.`}
        onClose={() => setToArchive(null)}
        onConfirm={() => { if (toArchive) deleteUser(toArchive.id); setToArchive(null); }}
      />
    </div>
  );
};

type MenuItem = { label: string; onClick: () => void; danger?: boolean } | { divider: true };

const RowMenu = ({ items, onClick }: { items: MenuItem[]; onClick: (e: React.MouseEvent) => void }) => {
  return (
    <motion.div role="menu" onClick={onClick}
      initial={{ opacity: 0, scale: 0.96, y: -4 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96, y: -4 }} transition={{ duration: 0.14 }}
      className="absolute right-5 top-[calc(100%-6px)] z-20 w-[220px] origin-top-right bg-bg-card border border-border rounded-xl shadow-[0_12px_32px_rgba(16,24,40,.14)] p-1.5 flex flex-col">
      {items.map((it, i) => 'divider' in it
        ? <div key={i} className="h-px bg-border/60 my-1" />
        : <button key={i} role="menuitem" onClick={it.onClick}
            className={cn('h-10 px-3 rounded-lg text-left text-sm hover:bg-bg-hover transition-colors', it.danger ? 'text-danger font-medium' : 'text-text-primary')}>
            {it.label}
          </button>)}
    </motion.div>
  );
};

const SheetBtn = ({ children, onClick, className }: { children: React.ReactNode; onClick: () => void; className?: string }) => (
  <button onClick={onClick} className={cn('press h-[52px] text-left text-base font-medium text-text-primary', className)}>{children}</button>
);


export default AdminsPage;
