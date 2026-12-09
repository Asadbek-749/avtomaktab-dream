import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { IconChevronLeft, IconEdit, IconArchive, IconSearch, IconPhone } from '@tabler/icons-react';
import { useBranchStore } from '../../store/branchStore';
import { useStudentStore } from '../../store/studentStore';
import { useGroupStore } from '../../store/groupStore';
import { useUserStore } from '../../store/userStore';
import { useCashStore } from '../../store/cashStore';
import { usePaymentStore } from '../../store/paymentStore';
import { Modal } from '../../components/ui/Modal';
import { Input } from '../../components/ui/Input';
import { Button, cn } from '../../components/ui/Button';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { CountUp } from '../../components/ui/CountUp';
import { initials } from '../../components/layout/navConfig';
import { compact, money, UZ_MONTHS } from '../../utils/format';
import { useForm as useRHForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import type { Role } from '../../types';

const branchSchema = z.object({
  name: z.string().min(3, 'Filial nomi kiritilishi shart'),
  address: z.string().min(5, 'Manzil kiritilishi shart'),
});
type BranchForm = z.infer<typeof branchSchema>;
type Tab = 'staff' | 'groups' | 'students' | 'finance';

const ROLE: Record<Role, [string, string]> = {
  superadmin: ['Superadmin', 'bg-accent/10 text-accent'],
  admin: ['Admin', 'bg-[#FEF0C7] text-[#93370D]'],
  teacher: ["O'qituvchi", 'bg-accent/10 text-accent'],
  instructor: ['Instruktor', 'bg-[#F4F3FF] text-[#5925DC]'],
};
const ROLE_ORDER: Record<Role, number> = { superadmin: 0, admin: 1, teacher: 2, instructor: 3 };
const PAGE = 20;

const fmtDate = (iso?: string) => {
  if (!iso) return '—';
  const d = new Date(iso);
  return `${d.getDate()}-${UZ_MONTHS[d.getMonth()].toLowerCase()}, ${d.getFullYear()}`;
};

export const BranchDetailsPage = () => {
  const { id: branchId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>('staff');
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const [editOpen, setEditOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);

  const { branches, deleteBranch, updateBranch, fetchBranches } = useBranchStore();
  const { students, fetchStudents } = useStudentStore();
  const { groups, fetchGroups } = useGroupStore();
  const { users, fetchUsers } = useUserStore();
  const { reports: cashReports, fetchReports } = useCashStore();
  const { payments, fetchPayments } = usePaymentStore();

  useEffect(() => {
    fetchBranches(); fetchStudents(); fetchGroups(); fetchUsers(); fetchReports(); fetchPayments();
  }, [fetchBranches, fetchStudents, fetchGroups, fetchUsers, fetchReports, fetchPayments]);

  const branch = branches.find(b => b.id === branchId);

  const { register, handleSubmit, reset, formState: { errors } } = useRHForm<BranchForm>({ resolver: zodResolver(branchSchema) });
  useEffect(() => { if (branch) reset({ name: branch.name, address: branch.address }); }, [branch, reset]);
  useEffect(() => { setQuery(''); setLimit(PAGE); }, [tab]);

  if (!branchId) return <div className="p-6 text-center mt-10 text-text-secondary">Filial topilmadi</div>;
  if (branches.length === 0) {
    return (
      <div className="p-12 flex flex-col items-center justify-center gap-4 fade">
        <div className="w-8 h-8 border-4 border-accent border-t-transparent rounded-full animate-spin" />
        <p className="text-text-secondary">Ma'lumotlar yuklanmoqda...</p>
      </div>
    );
  }
  if (!branch) {
    return (
      <div className="py-16 text-center pop">
        <p className="text-text-secondary font-medium">Filial topilmadi</p>
        <Link to="/superadmin/branches" className="text-accent font-semibold text-sm mt-2 inline-block">← Filiallarga qaytish</Link>
      </div>
    );
  }

  const onSubmit = async (data: BranchForm) => { await updateBranch(branch.id, data); setEditOpen(false); };

  const now = new Date();
  const monthName = UZ_MONTHS[now.getMonth()];
  const daysLeft = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() - now.getDate();

  const bStudents = students.filter(s => s.branchId === branchId);
  const liveStudents = bStudents.filter(s => s.status !== 'completed');
  const bGroups = groups.filter(g => g.branchId === branchId);
  const activeGroups = bGroups.filter(g => g.status === 'active');
  const staff = users.filter(u => u.branchId === branchId && !u.isDeleted).sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role] || a.name.localeCompare(b.name));
  const admin = staff.find(u => u.role === 'admin');
  const instructors = staff.filter(u => u.role === 'instructor');
  const manual = instructors.filter(u => u.transmission === 'manual').length;
  const bPayments = payments.filter(p => p.branchId === branchId);
  const monthIncome = bPayments
    .filter(p => { const d = new Date(p.date); return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth(); })
    .reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const debtOf = (s: { coursePrice: number; paidAmount: number }) => Math.max(0, Number(s.coursePrice || 0) - Number(s.paidAmount || 0));
  const totalDebt = liveStudents.reduce((s, x) => s + debtOf(x), 0);
  const totalPrice = liveStudents.reduce((s, x) => s + Number(x.coursePrice || 0), 0);
  const totalPaid = liveStudents.reduce((s, x) => s + Number(x.paidAmount || 0), 0);
  const pct = totalPrice > 0 ? Math.round((totalPaid / totalPrice) * 100) : 0;
  const cashReported = cashReports.filter(r => r.branchId === branchId && r.status === 'approved').reduce((s, r) => s + Number(r.totalAmount || 0), 0);
  const prices = liveStudents.map(s => Number(s.coursePrice || 0)).filter(Boolean);
  const typicalPrice = prices.length ? prices.sort((a, b) => a - b)[Math.floor(prices.length / 2)] : 0;

  const q = query.trim().toLowerCase();
  const filteredStudents = bStudents
    .filter(s => !q || `${s.firstName} ${s.lastName} ${s.phone}`.toLowerCase().includes(q))
    .sort((a, b) => debtOf(b) - debtOf(a));
  const groupName = (id?: string) => bGroups.find(g => g.id === id)?.name;
  const userName = (id?: string) => users.find(u => u.id === id)?.name;

  const tabs: [Tab, string, number | undefined][] = [
    ['staff', 'Xodimlar', staff.length],
    ['groups', 'Guruhlar', bGroups.length],
    ['students', "O'quvchilar", bStudents.length],
    ['finance', 'Moliya', undefined],
  ];

  const kpis = [
    { label: "O'quvchilar", value: liveStudents.length, tone: '' },
    { label: 'Faol guruhlar', value: activeGroups.length, tone: '' },
    { label: `${monthName} tushumi`, value: monthIncome, tone: 'text-success', money: true },
    { label: 'Qarzdorlik', value: totalDebt, tone: 'text-danger', money: true },
  ];

  /* ---------- tab kontenti ---------- */
  const StaffList = (
    <>
      {/* mobil */}
      <div className="md:hidden flex flex-col stagger">
        {staff.map(u => (
          <div key={u.id} className="flex items-center gap-3 py-2.5 border-t border-border/60 first:border-t-0">
            <span className="w-10 h-10 flex-none rounded-full bg-accent/10 text-accent flex items-center justify-center font-bold text-sm">{initials(u.name)}</span>
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-[15px] text-text-primary truncate">{u.name}</div>
              <div className="text-[13px] text-text-secondary truncate">{u.login}</div>
            </div>
            {u.phone && <a href={`tel:${u.phone}`} aria-label="Qo'ng'iroq" onClick={e => e.stopPropagation()} className="press w-10 h-10 rounded-xl flex items-center justify-center text-text-secondary hover:bg-bg-hover"><IconPhone size={18} /></a>}
            <span className={cn('px-2.5 py-[3px] rounded-full text-xs font-semibold whitespace-nowrap', ROLE[u.role][1])}>{ROLE[u.role][0]}</span>
          </div>
        ))}
      </div>
      {/* desktop */}
      <table className="hidden md:table w-full min-w-[640px] border-collapse text-sm">
        <thead><tr className="bg-bg-hover/60 text-text-secondary text-left text-[13px]">
          <th className="py-3 px-5 font-semibold">Xodim</th><th className="p-3 font-semibold">Lavozim</th>
          <th className="p-3 font-semibold">Telefon</th><th className="p-3 font-semibold">Qo'shilgan</th>
          <th className="p-3 pr-5 font-semibold">Holat</th>
        </tr></thead>
        <tbody className="stagger">
          {staff.map(u => (
            <tr key={u.id} className="border-t border-border/60 hover:bg-bg-hover/40 transition-colors">
              <td className="py-3 px-5"><div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-full bg-accent/10 text-accent font-bold text-[13px] flex items-center justify-center flex-none">{initials(u.name)}</span>
                <div className="min-w-0"><div className="font-semibold text-text-primary truncate">{u.name}</div><div className="text-[13px] text-text-secondary">{u.login}</div></div>
              </div></td>
              <td className="p-3"><span className={cn('px-2.5 py-[3px] rounded-full text-[13px] font-semibold', ROLE[u.role][1])}>{ROLE[u.role][0]}</span></td>
              <td className="p-3 text-text-primary tabular-nums">{u.phone ? <a href={`tel:${u.phone}`} className="hover:text-accent">{u.phone}</a> : '—'}</td>
              <td className="p-3 text-text-secondary">{fmtDate(u.createdAt)}</td>
              <td className="p-3 pr-5"><span className={cn('inline-flex items-center gap-1.5 text-[13px] font-medium', u.isActive ? 'text-success' : 'text-text-muted')}>
                <span className={cn('w-1.5 h-1.5 rounded-full', u.isActive ? 'bg-success' : 'bg-text-muted')} />{u.isActive ? 'Faol' : 'Nofaol'}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
      {staff.length === 0 && <Empty text="Xodimlar topilmadi" />}
    </>
  );

  const GroupsList = (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 md:gap-3 md:p-5 stagger">
      {bGroups.sort((a, b) => (a.status === b.status ? a.name.localeCompare(b.name) : a.status === 'active' ? -1 : 1)).map(g => {
        const gs = bStudents.filter(s => s.groupId === g.id);
        const debtors = gs.filter(s => debtOf(s) > 0).length;
        return (
          <div key={g.id} className="lift rounded-xl md:rounded-[14px] border border-border/70 p-3.5 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-display font-bold text-text-primary truncate">{g.name}</span>
              <span className={cn('px-2.5 py-[3px] rounded-full text-xs font-semibold', g.status === 'active' ? 'bg-success/10 text-success' : 'bg-bg-hover text-text-secondary')}>
                {g.status === 'active' ? 'Faol' : 'Tugagan'}
              </span>
            </div>
            <div className="text-[13px] text-text-secondary truncate">{userName(g.teacherId) || "O'qituvchi tayinlanmagan"}</div>
            <div className="flex gap-3 text-[13px]">
              <span className="text-text-primary"><b className="tabular-nums">{gs.length}</b> o'quvchi</span>
              {debtors > 0 && <span className="text-danger"><b className="tabular-nums">{debtors}</b> qarzdor</span>}
            </div>
          </div>
        );
      })}
      {bGroups.length === 0 && <Empty text="Guruhlar topilmadi" />}
    </div>
  );

  const StudentsList = (
    <div className="flex flex-col">
      <div className="relative md:m-5 md:mb-3 mb-3 md:max-w-sm">
        <IconSearch size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
        <input value={query} onChange={e => { setQuery(e.target.value); setLimit(PAGE); }} placeholder="Ism yoki telefon"
          className="w-full h-11 pl-10 pr-3 rounded-[10px] border border-border bg-bg-card text-base md:text-sm text-text-primary focus:outline-none focus:border-accent" />
      </div>
      {/* mobil */}
      <div className="md:hidden flex flex-col">
        {filteredStudents.slice(0, limit).map(s => {
          const d = debtOf(s);
          return (
            <div key={s.id} className="flex items-center gap-3 py-2.5 border-t border-border/60 first:border-t-0 fade">
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-[15px] text-text-primary truncate">{s.firstName} {s.lastName}</div>
                <div className="text-[13px] text-text-secondary truncate">{groupName(s.groupId) || '—'}</div>
              </div>
              <span className={cn('text-sm font-bold tabular-nums whitespace-nowrap', d > 0 ? 'text-danger' : 'text-success')}>{d > 0 ? `−${compact(d)}` : "To'langan"}</span>
              {s.phone && <a href={`tel:${s.phone}`} aria-label="Qo'ng'iroq" className="press w-10 h-10 -mr-2 rounded-xl flex items-center justify-center text-text-secondary hover:bg-bg-hover"><IconPhone size={18} /></a>}
            </div>
          );
        })}
      </div>
      {/* desktop */}
      <table className="hidden md:table w-full min-w-[640px] border-collapse text-sm">
        <thead><tr className="bg-bg-hover/60 text-text-secondary text-left text-[13px]">
          <th className="py-3 px-5 font-semibold">O'quvchi</th><th className="p-3 font-semibold">Telefon</th>
          <th className="p-3 font-semibold">Guruh</th><th className="p-3 pr-5 font-semibold text-right">Qarzdorlik</th>
        </tr></thead>
        <tbody>
          {filteredStudents.slice(0, limit).map(s => {
            const d = debtOf(s);
            return (
              <tr key={s.id} className="border-t border-border/60 hover:bg-bg-hover/40 transition-colors fade">
                <td className="py-3 px-5 font-semibold text-text-primary">{s.firstName} {s.lastName}</td>
                <td className="p-3 tabular-nums">{s.phone ? <a href={`tel:${s.phone}`} className="hover:text-accent">{s.phone}</a> : '—'}</td>
                <td className="p-3 text-text-secondary">{groupName(s.groupId) || '—'}</td>
                <td className={cn('p-3 pr-5 text-right font-semibold tabular-nums', d > 0 ? 'text-danger' : 'text-success')}>{d > 0 ? `${money(d)} so'm` : "Qarzi yo'q"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {filteredStudents.length === 0 && <Empty text={q ? 'Hech narsa topilmadi' : "O'quvchilar topilmadi"} />}
      {filteredStudents.length > limit && (
        <button onClick={() => setLimit(l => l + PAGE)} className="press self-center my-4 h-11 px-5 rounded-[10px] border border-border text-sm font-semibold text-text-primary hover:bg-bg-hover">
          Yana ko'rsatish ({filteredStudents.length - limit})
        </button>
      )}
    </div>
  );

  const Finance = (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 md:gap-4 md:p-5 stagger">
      {[
        { label: "To'langan (jami)", value: totalPaid, cls: 'bg-success/10 text-success' },
        { label: 'Qarzdorlik', value: totalDebt, cls: 'bg-danger/10 text-danger' },
        { label: 'Kassaga topshirilgan', value: cashReported, cls: 'bg-accent/10 text-accent', note: 'Tasdiqlangan hisobotlar' },
      ].map(f => (
        <div key={f.label} className={cn('rounded-xl md:rounded-[14px] p-4', f.cls.split(' ')[0])}>
          <div className="text-[13px] text-text-secondary">{f.label}</div>
          <div className={cn('font-display text-xl md:text-2xl font-extrabold mt-1 tabular-nums', f.cls.split(' ')[1])}>
            <CountUp value={f.value} format={money} /> <span className="text-sm font-semibold">so'm</span>
          </div>
          {f.note && <div className="text-xs text-text-muted mt-1">{f.note}</div>}
        </div>
      ))}
    </div>
  );

  const content = { staff: StaffList, groups: GroupsList, students: StudentsList, finance: Finance }[tab];

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      {/* sarlavha */}
      <nav aria-label="Yo'l" className="hidden md:flex text-sm text-text-secondary gap-2 fade">
        <Link to="/superadmin/branches" className="text-accent hover:underline">Filiallar</Link><span aria-hidden>/</span>
        <span className="text-text-primary font-medium truncate">{branch.name}</span>
      </nav>
      <div className="flex justify-between items-start gap-3 md:gap-4 flex-wrap rise">
        <div className="flex items-start gap-1 min-w-0 flex-1">
          <button onClick={() => navigate('/superadmin/branches')} aria-label="Orqaga" className="md:hidden press w-11 h-11 -ml-3 rounded-xl flex items-center justify-center text-text-primary flex-none">
            <IconChevronLeft size={24} />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="font-display text-[26px] md:text-[28px] font-extrabold text-text-primary tracking-tight leading-tight">{branch.name}</h1>
              <span className="hidden md:inline px-2.5 py-1 rounded-full bg-success/10 text-success text-[13px] font-semibold">Faol</span>
            </div>
            <p className="text-sm md:text-[15px] text-text-secondary mt-0.5 md:mt-1">
              {branch.address}<span className="md:hidden">{admin ? ` · admin ${admin.name.split(' ')[0]}` : ''}</span>
            </p>
          </div>
        </div>
        <div className="flex gap-2 md:flex-none -mr-2 md:mr-0">
          <button onClick={() => setEditOpen(true)} aria-label="Tahrirlash" className="press h-11 w-11 md:w-auto md:px-4 rounded-xl md:rounded-[10px] md:border md:border-border md:bg-bg-card text-text-primary md:text-sm font-semibold flex items-center justify-center gap-2 hover:bg-bg-hover">
            <IconEdit size={20} className="md:w-[18px] md:h-[18px]" /><span className="hidden md:inline">Tahrirlash</span>
          </button>
          <button onClick={() => setArchiveOpen(true)} aria-label="Arxivga o'tkazish" className="press h-11 w-11 md:w-auto md:px-4 rounded-xl md:rounded-[10px] md:border md:border-danger/30 md:bg-danger/5 text-danger md:text-sm font-semibold flex items-center justify-center gap-2 hover:bg-danger/10">
            <IconArchive size={20} className="md:w-[18px] md:h-[18px]" /><span className="hidden md:inline">Arxivga o'tkazish</span>
          </button>
        </div>
      </div>

      {/* mobil tab chiplari */}
      <div role="tablist" className="md:hidden flex gap-2 overflow-x-auto -mx-4 px-4 no-scrollbar fade">
        {tabs.map(([k, label, count]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={cn('press flex-none h-[38px] px-3.5 rounded-full text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap border transition-colors',
              tab === k ? 'bg-text-primary text-bg-card border-text-primary' : 'bg-bg-card text-text-primary border-border')}>
            {label}{count !== undefined && <span className="text-xs font-bold opacity-70">{count}</span>}
          </button>
        ))}
      </div>

      {/* KPI */}
      <div className="grid grid-cols-2 md:grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-2.5 md:gap-3 stagger">
        {kpis.map(k => (
          <div key={k.label} className="lift bg-bg-card md:border md:border-border rounded-2xl md:rounded-[14px] p-3.5 md:p-4">
            <div className="text-[13px] text-text-secondary truncate">{k.label}</div>
            <div className={cn('font-display text-[22px] md:text-2xl font-extrabold mt-1 tabular-nums text-text-primary', k.tone)}>
              {k.money ? <CountUp value={k.value} format={compact} /> : <CountUp value={k.value} />}
            </div>
          </div>
        ))}
      </div>

      <div className="flex gap-5 flex-wrap items-start">
        <section className="flex-[3_1_560px] min-w-0 w-full bg-bg-card md:border md:border-border rounded-[18px] md:rounded-2xl overflow-hidden rise">
          <div role="tablist" aria-label="Filial bo'limlari" className="hidden md:flex gap-1 px-4 border-b border-border overflow-x-auto no-scrollbar">
            {tabs.map(([k, label, count]) => (
              <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
                className={cn('relative h-[52px] px-3.5 text-sm whitespace-nowrap transition-colors', tab === k ? 'text-accent font-semibold' : 'text-text-secondary font-medium hover:text-text-primary')}>
                {label}{count !== undefined && ` · ${count}`}
                {tab === k && <motion.span layoutId="branch-detail-tab" className="absolute left-0 right-0 -bottom-px h-0.5 bg-accent rounded-full" />}
              </button>
            ))}
          </div>
          <div className="md:hidden flex justify-between items-center px-4 pt-4">
            <h2 className="font-display text-[17px] font-bold text-text-primary">{tabs.find(t => t[0] === tab)?.[1]}</h2>
          </div>
          <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}
            className="p-4 md:p-0 overflow-x-auto overflow-y-hidden">
            {content}
          </motion.div>
        </section>

        <aside className="flex-[1_1_280px] w-full flex flex-col gap-4 rise" style={{ animationDelay: '120ms' }}>
          <section className="bg-bg-card md:border md:border-border rounded-[18px] md:rounded-2xl p-4 md:p-5 flex flex-col gap-3.5">
            <h2 className="font-display text-base font-bold text-text-primary">Filial ma'lumotlari</h2>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2.5 text-sm">
              <dt className="text-text-secondary">Ochilgan</dt><dd className="font-medium text-text-primary">{fmtDate(branch.createdAt)}</dd>
              <dt className="text-text-secondary">Admin</dt><dd className="font-medium text-text-primary truncate">{admin?.name || 'Tayinlanmagan'}</dd>
              <dt className="text-text-secondary">Instruktorlar</dt><dd className="font-medium text-text-primary">{instructors.length} ta{manual ? ` (${manual} mexanika)` : ''}</dd>
              <dt className="text-text-secondary">Kurs narxi</dt><dd className="font-medium text-text-primary">{typicalPrice ? `${money(typicalPrice)} so'm` : '—'}</dd>
            </dl>
          </section>
          <section className="bg-bg-card md:border md:border-border rounded-[18px] md:rounded-2xl p-4 md:p-5 flex flex-col gap-3">
            <h2 className="font-display text-base font-bold text-text-primary">To'lov intizomi</h2>
            <div className="font-display text-[22px] font-extrabold text-text-primary">
              <CountUp value={pct} />% <span className="text-sm font-medium text-text-secondary">· {compact(totalPaid)} / {compact(totalPrice)}</span>
            </div>
            <div className="h-2.5 rounded-full bg-bg-hover overflow-hidden">
              <motion.div className={cn('h-full rounded-full', pct < 70 ? 'bg-[#F79009]' : 'bg-accent')}
                initial={{ width: 0 }} animate={{ width: `${Math.min(100, pct)}%` }} transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1], delay: 0.25 }} />
            </div>
            <p className="text-[13px] text-text-secondary">Oy oxirigacha {daysLeft} kun qoldi</p>
          </section>
        </aside>
      </div>

      <Modal isOpen={editOpen} onClose={() => setEditOpen(false)} title="Filialni tahrirlash">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input label="Filial nomi" placeholder="Masalan: Yunusobod filiali" error={errors.name?.message} {...register('name')} />
          <Input label="Manzil" placeholder="Masalan: Toshkent sh. Yunusobod tumani" error={errors.address?.message} {...register('address')} />
          <div className="flex justify-end gap-3 mt-6">
            <Button variant="outline" type="button" onClick={() => setEditOpen(false)}>Bekor qilish</Button>
            <Button type="submit">Saqlash</Button>
          </div>
        </form>
      </Modal>
      <ConfirmModal
        isOpen={archiveOpen}
        message={`"${branch.name}" arxivga o'tkazilsinmi? Uni keyin Arxiv bo'limidan tiklash mumkin.`}
        onClose={() => setArchiveOpen(false)}
        onConfirm={() => { deleteBranch(branch.id); setArchiveOpen(false); navigate('/superadmin/branches'); }}
      />
    </div>
  );
};

const Empty = ({ text }: { text: string }) => (
  <div className="col-span-full py-12 text-center text-text-muted font-medium pop">{text}</div>
);

export default BranchDetailsPage;
