import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  IconDownload, IconPlus, IconTrash, IconSearch, IconChevronRight, IconChevronDown,
  IconTrendingUp, IconTrendingDown, IconPhone,
} from '@tabler/icons-react';
import { useStudentStore } from '../../store/studentStore';
import { usePaymentStore } from '../../store/paymentStore';
import { useBranchStore } from '../../store/branchStore';
import { useExpenseStore } from '../../store/expenseStore';
import { useUserStore } from '../../store/userStore';
import { useGroupStore } from '../../store/groupStore';
import { useAuthStore } from '../../store/authStore';
import { cn } from '../../components/ui/Button';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { CountUp } from '../../components/ui/CountUp';
import { exportToExcel } from '../../utils/exportExcel';
import { compact, money, UZ_MONTHS } from '../../utils/format';
import { ExpenseForm } from './ExpenseForm';
import { IncomeForm } from './IncomeForm';
import { DataListModal } from './DataListModal';

type Period = 'today' | 'week' | 'month' | 'year' | 'all';
type Tab = 'all' | 'income' | 'expense' | 'debt';

const PERIODS: [Period, string][] = [['today', 'Bugun'], ['week', 'Hafta'], ['month', 'Oy'], ['year', 'Yil'], ['all', 'Hammasi']];
const MONTH_SHORT = ['Yan', 'Fev', 'Mar', 'Apr', 'May', 'Iyn', 'Iyl', 'Avg', 'Sen', 'Okt', 'Noy', 'Dek'];
const CATEGORY: Record<string, string> = { salary: 'Oylik maosh', fuel: "Yoqilg'i", rent: 'Ijara', tax: 'Soliq' };
const METHOD: Record<string, string> = { naqd: 'Naqd', karta: 'Karta', hisob: 'Hisob raqam' };
const PER_PAGE = 10;

/** [boshlanish, tugash) — joriy va oldingi davr */
const periodRange = (p: Period, shift = 0): [Date, Date] | null => {
  const now = new Date();
  const d0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (p === 'today') { const s = new Date(d0); s.setDate(s.getDate() - shift); const e = new Date(s); e.setDate(e.getDate() + 1); return [s, e]; }
  if (p === 'week') { const e = new Date(d0); e.setDate(e.getDate() + 1 - 7 * shift); const s = new Date(e); s.setDate(s.getDate() - 7); return [s, e]; }
  if (p === 'month') return [new Date(now.getFullYear(), now.getMonth() - shift, 1), new Date(now.getFullYear(), now.getMonth() - shift + 1, 1)];
  if (p === 'year') return [new Date(now.getFullYear() - shift, 0, 1), new Date(now.getFullYear() - shift + 1, 0, 1)];
  return null;
};
const inRange = (date: string, r: [Date, Date] | null) => {
  if (!r) return true;
  const d = new Date(date);
  return d >= r[0] && d < r[1];
};
const sum = <T,>(arr: T[], f: (x: T) => number) => arr.reduce((s, x) => s + (f(x) || 0), 0);
const debtOf = (s: { coursePrice: number; paidAmount: number }) => Math.max(0, (Number(s.coursePrice) || 0) - (Number(s.paidAmount) || 0));

const deltaPct = (cur: number, prev: number) => (prev > 0 ? Math.round(((cur - prev) / prev) * 100) : null);

export const SuperDashboard = () => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { students, fetchStudents } = useStudentStore();
  const { groups, fetchGroups } = useGroupStore();
  const { payments, fetchPayments, deletePayment } = usePaymentStore();
  const { expenses, fetchExpenses, deleteExpense } = useExpenseStore();
  const { branches, fetchBranches, activeBranchId, setActiveBranch } = useBranchStore();
  const { users, fetchUsers } = useUserStore();
  const user = useAuthStore(s => s.user);

  const [period, setPeriod] = useState<Period>('month');
  const [tab, setTab] = useState<Tab>(() => (['income', 'expense', 'debt'].includes(params.get('tab') || '') ? params.get('tab') as Tab : 'all'));
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState<string[]>([]);
  const [incomeOpen, setIncomeOpen] = useState(false);
  const [expenseOpen, setExpenseOpen] = useState(false);
  const [listModal, setListModal] = useState<'students' | 'groups' | 'employees' | null>(null);
  const [toDelete, setToDelete] = useState<{ id: string; type: 'income' | 'expense' } | null>(null);

  useEffect(() => {
    fetchStudents(); fetchGroups(); fetchPayments(); fetchExpenses(); fetchUsers(); fetchBranches();
  }, [fetchStudents, fetchGroups, fetchPayments, fetchExpenses, fetchUsers, fetchBranches]);

  /* ---------- Qamrov ---------- */
  const liveBranches = useMemo(() => branches.filter(b => !b.isDeleted), [branches]);
  const liveIds = useMemo(() => new Set(liveBranches.map(b => b.id)), [liveBranches]);
  const inScope = (branchId: string) => liveIds.has(branchId) && (!activeBranchId || branchId === activeBranchId);

  const activeGroups = groups.filter(g => g.status !== 'completed' && inScope(g.branchId));
  const activeGroupIds = new Set(activeGroups.map(g => g.id));
  const activeStudents = students.filter(s =>
    inScope(s.branchId) && s.status !== 'completed' && (!s.groupId || activeGroupIds.has(s.groupId) || !groups.some(g => g.id === s.groupId))
  );
  const employees = users.filter(u => !u.isDeleted && (u.role === 'teacher' || u.role === 'admin' || u.role === 'instructor') && (!activeBranchId || u.branchId === activeBranchId));

  const scopePayments = payments.filter(p => inScope(p.branchId));
  const scopeExpenses = expenses.filter(e => inScope(e.branchId));

  const cur = periodRange(period);
  const prev = periodRange(period, 1);
  const pPayments = scopePayments.filter(p => inRange(p.date, cur));
  const pExpenses = scopeExpenses.filter(e => inRange(e.date, cur));

  const income = sum(pPayments, p => Number(p.amount));
  const expense = sum(pExpenses, e => Number(e.amount));
  const net = income - expense;
  const prevIncome = prev ? sum(scopePayments.filter(p => inRange(p.date, prev)), p => Number(p.amount)) : 0;
  const prevExpense = prev ? sum(scopeExpenses.filter(e => inRange(e.date, prev)), e => Number(e.amount)) : 0;
  const debtors = activeStudents.filter(s => debtOf(s) > 0);
  const totalDebt = sum(debtors, debtOf);
  const margin = income > 0 ? Math.round((net / income) * 100) : 0;

  const periodLabel = useMemo(() => {
    const n = new Date();
    if (period === 'today') return 'Bugun';
    if (period === 'week') return 'Oxirgi 7 kun';
    if (period === 'month') return `${UZ_MONTHS[n.getMonth()]} ${n.getFullYear()}`;
    if (period === 'year') return `${n.getFullYear()}-yil`;
    return 'Barcha vaqt';
  }, [period]);
  const scopeLabel = activeBranchId ? liveBranches.find(b => b.id === activeBranchId)?.name || 'Filial' : 'barcha filiallar';
  const prevWord = { today: 'kechaga', week: "o'tgan haftaga", month: "o'tgan oyga", year: "o'tgan yilga", all: '' }[period];

  /* ---------- Diagramma: oxirgi 6 oy ---------- */
  const chart = useMemo(() => {
    const n = new Date();
    const rows = Array.from({ length: 6 }, (_, i) => {
      const d = new Date(n.getFullYear(), n.getMonth() - 5 + i, 1);
      const r: [Date, Date] = [d, new Date(d.getFullYear(), d.getMonth() + 1, 1)];
      return {
        label: MONTH_SHORT[d.getMonth()],
        inc: sum(scopePayments.filter(p => inRange(p.date, r)), p => Number(p.amount)),
        exp: sum(scopeExpenses.filter(e => inRange(e.date, r)), e => Number(e.amount)),
      };
    });
    const max = Math.max(1, ...rows.flatMap(r => [r.inc, r.exp]));
    return { rows, max };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payments, expenses, activeBranchId, liveIds]);

  /* ---------- Filiallar kesimi ---------- */
  const branchRows = liveBranches.map(b => {
    const st = students.filter(s => s.branchId === b.id && s.status !== 'completed');
    const price = sum(st, s => Number(s.coursePrice));
    const paid = sum(st, s => Number(s.paidAmount));
    return {
      id: b.id,
      name: b.name,
      students: st.length,
      income: sum(payments.filter(p => p.branchId === b.id && inRange(p.date, cur)), p => Number(p.amount)),
      debt: sum(st, debtOf),
      pct: price > 0 ? Math.round((paid / price) * 100) : 0,
    };
  }).sort((a, b) => b.income - a.income);

  /* ---------- Diqqat ---------- */
  const missingDocs = activeStudents.filter(s => {
    const d = s.providedDocuments;
    return !d || !d.photo || !d.form083 || !d.passport;
  }).length;
  const waitingPractice = activeStudents.filter(s => s.practiceStatus === 'waiting').length;
  const attention = [
    { n: missingDocs, text: "o'quvchida hujjat yetishmaydi", tone: 'bg-danger/10', num: 'text-danger', go: () => navigate('/superadmin/documents') },
    { n: debtors.length, text: "qarzdor o'quvchi", tone: 'bg-warning/10', num: 'text-warning', go: () => { setTab('debt'); setPage(1); document.getElementById('ops')?.scrollIntoView({ behavior: 'smooth' }); } },
    { n: waitingPractice, text: "o'quvchi amaliyotni kutmoqda", tone: 'bg-accent/10', num: 'text-accent', go: () => navigate('/superadmin/instructors') },
    { n: activeGroups.length, text: 'faol guruh', tone: 'bg-bg-hover', num: 'text-text-primary', go: () => setListModal('groups') },
  ];

  /* ---------- Operatsiyalar ---------- */
  const transactions = useMemo(() => {
    const list = [
      ...pPayments.map(p => {
        const s = students.find(x => x.id === p.studentId);
        return {
          id: p.id, type: 'income' as const, date: new Date(p.date), amount: Number(p.amount) || 0,
          title: s ? `${s.firstName} ${s.lastName}` : "Noma'lum o'quvchi",
          note: p.method ? METHOD[p.method] : p.note || '',
          branch: branches.find(b => b.id === p.branchId)?.name || '',
          by: users.find(u => u.id === p.addedBy)?.name || '',
        };
      }),
      ...pExpenses.map(e => ({
        id: e.id, type: 'expense' as const, date: new Date(e.date), amount: Number(e.amount) || 0,
        title: CATEGORY[e.category] || e.category, note: e.note || '',
        branch: branches.find(b => b.id === e.branchId)?.name || '',
        by: users.find(u => u.id === e.addedBy)?.name || '',
      })),
    ].sort((a, b) => b.date.getTime() - a.date.getTime());
    const q = query.trim().toLowerCase();
    return q ? list.filter(t => `${t.title} ${t.note} ${t.branch}`.toLowerCase().includes(q)) : list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payments, expenses, students, users, branches, period, activeBranchId, liveIds, query]);

  const tabList = tab === 'income' || tab === 'expense' ? transactions.filter(t => t.type === tab) : transactions;

  const debtGroups = useMemo(() => {
    const map = new Map<string, { id: string; name: string; debt: number; price: number; paid: number; list: typeof debtors }>();
    debtors.forEach(s => {
      const id = s.groupId || 'none';
      if (!map.has(id)) map.set(id, { id, name: groups.find(g => g.id === id)?.name || 'Guruhsiz', debt: 0, price: 0, paid: 0, list: [] });
      const g = map.get(id)!;
      g.list.push(s); g.debt += debtOf(s); g.price += Number(s.coursePrice) || 0; g.paid += Number(s.paidAmount) || 0;
    });
    return Array.from(map.values()).sort((a, b) => b.debt - a.debt);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [students, groups, activeBranchId, liveIds]);

  const listLen = tab === 'debt' ? debtGroups.length : tabList.length;
  const pages = Math.max(1, Math.ceil(listLen / PER_PAGE));
  useEffect(() => { if (page > pages) setPage(pages); }, [page, pages]);
  const pageSlice = <T,>(a: T[]) => a.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  const confirmDelete = async () => {
    if (!toDelete) return;
    const t = toDelete;
    setToDelete(null);
    if (t.type === 'income') await deletePayment(t.id); else await deleteExpense(t.id);
  };

  const handleExport = () => {
    if (tab === 'debt') {
      exportToExcel({
        data: debtors.map(s => ({ name: `${s.firstName} ${s.lastName}`, phone: s.phone, group: groups.find(g => g.id === s.groupId)?.name || '', price: Number(s.coursePrice), paid: Number(s.paidAmount), debt: debtOf(s) })),
        columns: [
          { header: "O'quvchi", key: 'name' }, { header: 'Telefon', key: 'phone' }, { header: 'Guruh', key: 'group' },
          { header: 'Kurs narxi', key: 'price' }, { header: "To'langan", key: 'paid' }, { header: 'Qarz', key: 'debt' },
        ],
        fileName: 'Qarzdorlar',
      });
      return;
    }
    exportToExcel({
      data: tabList.map(t => ({ date: t.date.toLocaleDateString('ru-RU'), type: t.type === 'income' ? 'Kirim' : 'Chiqim', title: t.title, note: t.note, branch: t.branch, amount: t.amount, by: t.by })),
      columns: [
        { header: 'Sana', key: 'date' }, { header: 'Turi', key: 'type' }, { header: 'Maqsad', key: 'title' }, { header: 'Izoh', key: 'note' },
        { header: 'Filial', key: 'branch' }, { header: 'Summa', key: 'amount' }, { header: 'Kiritdi', key: 'by' },
      ],
      fileName: `Moliyaviy_hisobot_${periodLabel}`,
    });
  };

  const kpis = [
    { label: 'Tushum', value: income, color: 'text-text-primary', delta: deltaPct(income, prevIncome), good: (d: number) => d >= 0 },
    { label: 'Xarajat', value: expense, color: 'text-text-primary', delta: deltaPct(expense, prevExpense), good: (d: number) => d <= 0 },
    { label: 'Sof foyda', value: net, color: net < 0 ? 'text-danger' : 'text-accent', delta: deltaPct(net, prevIncome - prevExpense), good: (d: number) => d >= 0, note: `marja ${margin}%` },
    { label: 'Qarzdorlik', value: totalDebt, color: 'text-danger', chip: `${debtors.length} kishi`, note: 'umumiy qoldiq' },
  ];
  const netDelta = deltaPct(net, prevIncome - prevExpense);
  const firstName = user?.name?.split(' ')[0] || '';
  const hour = new Date().getHours();
  const greet = hour < 11 ? 'Xayrli tong' : hour < 18 ? 'Xayrli kun' : 'Xayrli kech';

  return (
    <div className="space-y-4 md:space-y-6">
      {/* ===== Sarlavha (desktop) ===== */}
      <div className="hidden md:flex justify-between items-end gap-4 flex-wrap rise">
        <div>
          <h1 className="font-display text-[28px] font-extrabold text-text-primary tracking-tight">Umumiy hisobot</h1>
          <p className="text-[15px] text-text-secondary mt-1">{periodLabel} · {scopeLabel}</p>
        </div>
        <div className="flex gap-2 flex-wrap items-center">
          <PeriodSwitch value={period} onChange={p => { setPeriod(p); setPage(1); }} layoutId="period-d" />
          <BranchSelect value={activeBranchId} onChange={setActiveBranch} branches={liveBranches} />
          <button onClick={handleExport} className="press h-11 px-3.5 rounded-[10px] border border-border bg-bg-card text-sm font-semibold text-text-secondary hover:bg-bg-hover flex items-center gap-2">
            <IconDownload size={18} /> Excel
          </button>
          <button onClick={() => setIncomeOpen(true)} className="press h-11 px-3.5 rounded-[10px] bg-success text-white text-sm font-semibold flex items-center gap-1.5 hover:bg-success/90">
            <IconPlus size={18} /> Tushum
          </button>
          <button onClick={() => setExpenseOpen(true)} className="press h-11 px-3.5 rounded-[10px] bg-danger text-white text-sm font-semibold flex items-center gap-1.5 hover:bg-danger/90">
            <IconPlus size={18} /> Xarajat
          </button>
        </div>
      </div>

      {/* ===== Mobil: brend kartasi ===== */}
      <section className="md:hidden bg-brand text-white rounded-[20px] p-4 flex flex-col gap-3 pop">
        <div>
          <h1 className="font-display text-[22px] font-extrabold leading-tight">{greet}{firstName && `, ${firstName}`}</h1>
          <div className="text-sm text-[#C7D2FE] mt-0.5">{periodLabel} · {activeBranchId ? scopeLabel : `${liveBranches.length} filial`}</div>
        </div>
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[13px] text-[#C7D2FE]">Sof foyda</div>
            <div className="font-display text-[32px] font-extrabold leading-tight tabular-nums truncate">
              <CountUp value={net} format={v => money(v)} />
            </div>
            <div className="text-[13px] text-[#C7D2FE]">so'm · marja {margin}%</div>
          </div>
          {netDelta !== null && (
            <span className={cn('flex-none px-2.5 py-1 rounded-full text-[13px] font-bold', netDelta >= 0 ? 'bg-[#12B76A]/20 text-[#6CE9A6]' : 'bg-[#F04438]/25 text-[#FDA29B]')}>
              {netDelta >= 0 ? '+' : '−'}{Math.abs(netDelta)}%
            </span>
          )}
        </div>
      </section>

      {/* ===== Mobil: boshqaruv ===== */}
      <div className="md:hidden space-y-2.5">
        <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4">
          {PERIODS.map(([k, l]) => (
            <button key={k} onClick={() => { setPeriod(k); setPage(1); }}
              className={cn('press flex-none h-[38px] px-3.5 rounded-full text-sm font-semibold border transition-colors',
                period === k ? 'bg-text-primary text-bg-card border-text-primary' : 'bg-bg-card text-text-secondary border-border')}>
              {l}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-[1fr_auto_auto_auto] gap-2">
          <BranchSelect value={activeBranchId} onChange={setActiveBranch} branches={liveBranches} />
          <IconBtn label="Tushum qo'shish" className="bg-success text-white" onClick={() => setIncomeOpen(true)}><IconTrendingUp size={20} /></IconBtn>
          <IconBtn label="Xarajat qo'shish" className="bg-danger text-white" onClick={() => setExpenseOpen(true)}><IconTrendingDown size={20} /></IconBtn>
          <IconBtn label="Excel" className="bg-bg-card border border-border text-text-secondary" onClick={handleExport}><IconDownload size={20} /></IconBtn>
        </div>
      </div>

      {/* ===== KPI ===== */}
      <div key={`${period}-${activeBranchId}`} className="flex md:grid md:grid-cols-4 gap-2.5 md:gap-4 overflow-x-auto no-scrollbar -mx-4 px-4 md:mx-0 md:px-0 snap-x snap-mandatory stagger">
        {kpis.map(k => (
          <div key={k.label} className="lift flex-none w-[156px] md:w-auto snap-start bg-bg-card md:border md:border-border rounded-2xl p-3.5 md:p-5 flex flex-col gap-1.5 md:gap-2.5">
            <div className="text-[13px] md:text-sm font-medium text-text-secondary">{k.label}</div>
            <div className={cn('font-display font-extrabold tabular-nums whitespace-nowrap', k.color)}>
              <span className="md:hidden text-xl">{compact(k.value)}</span>
              <span className="hidden md:inline text-[26px]"><CountUp value={k.value} format={v => money(v)} /> <span className="text-sm font-semibold text-text-muted">so'm</span></span>
            </div>
            <div className="flex items-center gap-1.5 text-xs md:text-[13px] min-h-[22px]">
              {k.chip ? (
                <span className="px-2 py-0.5 rounded-full font-semibold bg-danger/10 text-danger">{k.chip}</span>
              ) : k.delta !== null && k.delta !== undefined ? (
                <span className={cn('px-2 py-0.5 rounded-full font-semibold', k.good!(k.delta) ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger')}>
                  {k.delta >= 0 ? '+' : '−'}{Math.abs(k.delta)}%
                </span>
              ) : null}
              <span className="text-text-secondary truncate">{k.note || (k.delta !== null && k.delta !== undefined ? prevWord : '')}</span>
            </div>
          </div>
        ))}
        <button onClick={() => setListModal('students')} className="press md:hidden flex-none w-[156px] snap-start bg-bg-card rounded-2xl p-3.5 flex flex-col gap-1.5 text-left">
          <div className="text-[13px] font-medium text-text-secondary">O'quvchilar</div>
          <div className="font-display text-xl font-extrabold text-text-primary tabular-nums"><CountUp value={activeStudents.length} /></div>
          <div className="text-xs text-text-secondary">{employees.length} xodim · {activeGroups.length} guruh</div>
        </button>
      </div>

      {/* ===== Diagramma + Diqqat ===== */}
      <div className="flex flex-col lg:flex-row gap-4">
        <section className="lg:flex-[2] min-w-0 bg-bg-card md:border md:border-border rounded-[18px] md:rounded-2xl p-4 md:px-6 md:py-5 flex flex-col gap-3 md:gap-4 rise">
          <div className="flex justify-between items-center gap-3 flex-wrap">
            <h2 className="font-display text-[17px] md:text-lg font-bold text-text-primary">Tushum va xarajat</h2>
            <Legend />
          </div>
          <BarChart rows={chart.rows} max={chart.max} />
        </section>

        <section className="hidden md:flex lg:flex-1 bg-bg-card border border-border rounded-2xl px-6 py-5 flex-col gap-3 rise">
          <h2 className="font-display text-lg font-bold text-text-primary">Diqqat talab qiladi</h2>
          <div className="flex flex-col gap-2.5 stagger">
            {attention.map(a => (
              <button key={a.text} onClick={a.go} className={cn('press flex gap-3 items-center p-3 rounded-xl text-left min-h-[48px] hover:brightness-[0.98]', a.tone)}>
                <span className={cn('font-display font-extrabold text-xl w-10 tabular-nums', a.num)}><CountUp value={a.n} /></span>
                <span className="flex-1 text-sm text-text-primary">{a.text}</span>
                <IconChevronRight size={18} className="text-text-muted" />
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* ===== Mobil: diqqat ===== */}
      <div className="md:hidden grid grid-cols-2 gap-2.5 stagger">
        {attention.map(a => (
          <button key={a.text} onClick={a.go} className={cn('press rounded-2xl p-3.5 text-left flex flex-col gap-1', a.tone)}>
            <span className={cn('font-display font-extrabold text-2xl tabular-nums', a.num)}>{a.n}</span>
            <span className="text-[13px] text-text-primary leading-snug">{a.text}</span>
          </button>
        ))}
      </div>

      {/* ===== Filiallar kesimida ===== */}
      <section className="bg-bg-card md:border md:border-border rounded-[18px] md:rounded-2xl overflow-hidden rise">
        <div className="px-4 md:px-6 pt-4 pb-2 md:py-[18px] flex justify-between items-center gap-3">
          <h2 className="font-display text-[17px] md:text-lg font-bold text-text-primary">
            <span className="md:hidden">Filiallar</span><span className="hidden md:inline">Filiallar kesimida</span>
          </h2>
          <button onClick={() => navigate('/superadmin/branches')} className="text-sm font-semibold text-accent hover:underline">
            <span className="md:hidden">Hammasi</span><span className="hidden md:inline">Barcha filiallar</span>
          </button>
        </div>

        <ul className="md:hidden px-4 pb-1 stagger">
          {branchRows.map(b => (
            <li key={b.id}>
              <button onClick={() => navigate(`/superadmin/branches/${b.id}`)} className="press w-full text-left flex flex-col gap-2 py-3 border-t border-border/60">
                <div className="flex justify-between items-center">
                  <strong className="text-[15px] text-text-primary">{b.name}</strong>
                  <IconChevronRight size={18} className="text-text-muted" />
                </div>
                <div className="flex justify-between gap-2 text-[13px] text-text-secondary">
                  <span>{b.students} o'quvchi · tushum {compact(b.income)}</span>
                  <span className="text-danger font-semibold whitespace-nowrap">qarz {compact(b.debt)}</span>
                </div>
                <ProgressBar pct={b.pct} className="h-1.5" warn />
              </button>
            </li>
          ))}
          {branchRows.length === 0 && <li className="py-8 text-center text-text-muted">Filiallar yo'q</li>}
        </ul>

        <div className="hidden md:block overflow-x-auto overflow-y-hidden">
          <table className="w-full min-w-[720px] border-collapse text-sm">
            <thead>
              <tr className="bg-bg-hover text-text-secondary text-[13px] text-left">
                <th className="px-6 py-3 font-semibold">Filial</th>
                <th className="px-3 py-3 font-semibold">O'quvchilar</th>
                <th className="px-3 py-3 font-semibold text-right">Tushum</th>
                <th className="px-3 py-3 font-semibold text-right">Qarz</th>
                <th className="px-6 py-3 font-semibold">To'lov intizomi</th>
              </tr>
            </thead>
            <tbody className="stagger">
              {branchRows.map(b => (
                <tr key={b.id} onClick={() => navigate(`/superadmin/branches/${b.id}`)} className="border-t border-border/60 hover:bg-bg-hover/60 cursor-pointer transition-colors">
                  <td className="px-6 py-3.5 font-semibold text-text-primary">{b.name}</td>
                  <td className="px-3 py-3.5 text-text-secondary">{b.students} ta</td>
                  <td className="px-3 py-3.5 text-right tabular-nums text-success font-semibold">{money(b.income)}</td>
                  <td className="px-3 py-3.5 text-right tabular-nums text-danger font-semibold">{money(b.debt)}</td>
                  <td className="px-6 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <ProgressBar pct={b.pct} className="flex-1 max-w-[180px] h-2" />
                      <span className="text-[13px] font-semibold text-text-secondary w-10">{b.pct}%</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* ===== Operatsiyalar ===== */}
      <section id="ops" className="space-y-3 md:space-y-4 scroll-mt-20">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <h2 className="font-display text-[17px] md:text-lg font-bold text-text-primary">Moliyaviy operatsiyalar</h2>
          {tab !== 'debt' && (
            <div className="relative md:w-72">
              <IconSearch size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
              <input
                value={query}
                onChange={e => { setQuery(e.target.value); setPage(1); }}
                placeholder="Qidirish..."
                className="w-full h-11 pl-10 pr-3 rounded-[10px] border border-border bg-bg-card text-base md:text-sm text-text-primary focus:outline-none focus:border-accent"
              />
            </div>
          )}
        </div>

        <div role="tablist" className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 md:mx-0 md:px-0">
          {([['all', 'Hammasi', transactions.length], ['income', 'Tushumlar', transactions.filter(t => t.type === 'income').length], ['expense', 'Xarajatlar', transactions.filter(t => t.type === 'expense').length], ['debt', 'Qarzdorlik', debtors.length]] as const).map(([k, l, c]) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => { setTab(k); setPage(1); }}
              className={cn('press relative flex-none h-10 px-4 rounded-full text-sm font-semibold whitespace-nowrap border transition-colors',
                tab === k ? 'text-white border-accent' : 'bg-bg-card text-text-secondary border-border hover:bg-bg-hover')}>
              {tab === k && <motion.span layoutId="ops-tab" className="absolute inset-0 rounded-full bg-accent" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
              <span className="relative">{l} <span className="opacity-75">{c}</span></span>
            </button>
          ))}
        </div>

        <div key={`${tab}-${page}-${period}`} className="bg-bg-card md:border md:border-border rounded-[18px] md:rounded-2xl overflow-hidden">
          {tab === 'debt' ? (
            debtGroups.length === 0 ? <EmptyRow text="Qarzdorlar yo'q" /> : (
              <ul className="stagger divide-y divide-border/60">
                {pageSlice(debtGroups).map(g => {
                  const open = expanded.includes(g.id);
                  const pct = g.price > 0 ? Math.round((g.paid / g.price) * 100) : 0;
                  return (
                    <li key={g.id}>
                      <button
                        onClick={() => setExpanded(e => (open ? e.filter(x => x !== g.id) : [...e, g.id]))}
                        className="w-full flex items-center gap-3 px-4 md:px-6 py-3.5 text-left hover:bg-bg-hover/60 transition-colors"
                        aria-expanded={open}
                      >
                        <motion.span animate={{ rotate: open ? 90 : 0 }} className="text-text-muted flex-none"><IconChevronRight size={18} /></motion.span>
                        <div className="flex-1 min-w-0">
                          <div className="font-semibold text-text-primary truncate">{g.name} <span className="text-xs font-medium text-text-muted">· {g.list.length} kishi</span></div>
                          <ProgressBar pct={pct} className="h-1.5 mt-2 max-w-[260px]" />
                        </div>
                        <div className="text-right">
                          <div className="font-bold text-danger tabular-nums whitespace-nowrap"><span className="md:hidden">{compact(g.debt)}</span><span className="hidden md:inline">{money(g.debt)} so'm</span></div>
                          <div className="text-xs text-text-muted">{pct}% to'langan</div>
                        </div>
                      </button>
                      {open && (
                        <ul className="bg-bg-hover/40 stagger">
                          {g.list.map(s => (
                            <li key={s.id} className="flex items-center gap-3 pl-11 md:pl-14 pr-4 md:pr-6 py-2.5 border-t border-border/40">
                              <div className="flex-1 min-w-0">
                                <div className="font-medium text-text-primary truncate">{s.firstName} {s.lastName}</div>
                                <a href={`tel:${s.phone}`} className="text-[13px] text-text-secondary inline-flex items-center gap-1 hover:text-accent"><IconPhone size={13} />{s.phone}</a>
                              </div>
                              <div className="text-right">
                                <div className="font-semibold text-danger tabular-nums">{money(debtOf(s))}</div>
                                <div className="text-xs text-text-muted">{money(Number(s.coursePrice))} dan</div>
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  );
                })}
              </ul>
            )
          ) : tabList.length === 0 ? <EmptyRow text="Bu davrda operatsiyalar yo'q" /> : (
            <>
              <ul className="md:hidden stagger divide-y divide-border/60">
                {pageSlice(tabList).map(t => (
                  <li key={`${t.type}-${t.id}`} className="flex items-center gap-3 px-4 py-3">
                    <span className={cn('w-10 h-10 rounded-xl flex items-center justify-center flex-none', t.type === 'income' ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger')}>
                      {t.type === 'income' ? <IconTrendingUp size={20} /> : <IconTrendingDown size={20} />}
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block font-medium text-text-primary truncate">{t.title}</span>
                      <span className="block text-xs text-text-muted truncate">
                        {t.date.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' })}{t.branch && ` · ${t.branch}`}{t.note && ` · ${t.note}`}
                      </span>
                    </span>
                    <span className={cn('font-bold tabular-nums whitespace-nowrap text-sm', t.type === 'income' ? 'text-success' : 'text-danger')}>
                      {t.type === 'income' ? '+' : '−'}{compact(t.amount)}
                    </span>
                    <button onClick={() => setToDelete({ id: t.id, type: t.type })} aria-label="O'chirish"
                      className="w-10 h-10 -mr-2 rounded-lg flex items-center justify-center text-text-muted hover:text-danger hover:bg-danger/10">
                      <IconTrash size={18} />
                    </button>
                  </li>
                ))}
              </ul>
              <div className="hidden md:block overflow-x-auto overflow-y-hidden">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="bg-bg-hover text-text-secondary text-[13px] text-left">
                      <th className="px-6 py-3 font-semibold">Sana</th>
                      <th className="px-3 py-3 font-semibold">Turi</th>
                      <th className="px-3 py-3 font-semibold">Maqsad</th>
                      <th className="px-3 py-3 font-semibold">Izoh</th>
                      <th className="px-3 py-3 font-semibold">Filial / xodim</th>
                      <th className="px-3 py-3 font-semibold text-right">Summa</th>
                      <th className="px-6 py-3 w-14" />
                    </tr>
                  </thead>
                  <tbody className="stagger">
                    {pageSlice(tabList).map(t => (
                      <tr key={`${t.type}-${t.id}`} className="group border-t border-border/60 hover:bg-bg-hover/60 transition-colors">
                        <td className="px-6 py-3 whitespace-nowrap text-text-secondary tabular-nums">
                          {t.date.toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </td>
                        <td className="px-3 py-3">
                          <span className={cn('px-2.5 py-0.5 rounded-full text-xs font-semibold', t.type === 'income' ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger')}>
                            {t.type === 'income' ? 'Tushum' : 'Xarajat'}
                          </span>
                        </td>
                        <td className="px-3 py-3 font-medium text-text-primary">{t.title}</td>
                        <td className="px-3 py-3 text-text-secondary">{t.note || '—'}</td>
                        <td className="px-3 py-3 text-text-secondary">{t.branch}<div className="text-xs text-text-muted">{t.by}</div></td>
                        <td className={cn('px-3 py-3 text-right font-bold tabular-nums whitespace-nowrap', t.type === 'income' ? 'text-success' : 'text-danger')}>
                          {t.type === 'income' ? '+' : '−'}{money(t.amount)}
                        </td>
                        <td className="px-6 py-3 text-right">
                          <button onClick={() => setToDelete({ id: t.id, type: t.type })} aria-label="O'chirish"
                            className="w-9 h-9 rounded-lg inline-flex items-center justify-center text-text-muted hover:text-danger hover:bg-danger/10">
                            <IconTrash size={17} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {listLen > PER_PAGE && (
            <div className="flex items-center justify-between gap-3 px-4 md:px-6 py-3 border-t border-border/60">
              <span className="text-sm text-text-muted">Jami {listLen} ta</span>
              <div className="flex items-center gap-2">
                <PageBtn disabled={page === 1} onClick={() => setPage(p => p - 1)}><IconChevronDown size={18} className="rotate-90" /></PageBtn>
                <span className="text-sm font-semibold tabular-nums px-1">{page} / {pages}</span>
                <PageBtn disabled={page >= pages} onClick={() => setPage(p => p + 1)}><IconChevronRight size={18} /></PageBtn>
              </div>
            </div>
          )}
        </div>
      </section>

      {expenseOpen && <ExpenseForm onClose={() => setExpenseOpen(false)} />}
      {incomeOpen && <IncomeForm onClose={() => setIncomeOpen(false)} />}
      <DataListModal
        isOpen={!!listModal}
        onClose={() => setListModal(null)}
        type={listModal}
        students={activeStudents}
        groups={activeGroups}
        employees={employees}
        branches={branches}
      />
      <ConfirmModal
        isOpen={!!toDelete}
        message="Bu operatsiya o'chirilsinmi? Bu amalni qaytarib bo'lmaydi."
        onClose={() => setToDelete(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
};

/* ================= Yordamchi komponentlar ================= */

const PeriodSwitch = ({ value, onChange, layoutId }: { value: Period; onChange: (p: Period) => void; layoutId: string }) => (
  <div role="group" aria-label="Davr" className="flex bg-bg-card border border-border rounded-[10px] p-[3px] gap-0.5">
    {PERIODS.map(([k, l]) => (
      <button key={k} aria-pressed={value === k} onClick={() => onChange(k)}
        className={cn('relative h-[38px] px-3 rounded-[7px] text-sm transition-colors', value === k ? 'text-accent font-semibold' : 'text-text-secondary font-medium hover:text-text-primary')}>
        {value === k && <motion.span layoutId={layoutId} className="absolute inset-0 rounded-[7px] bg-accent/10" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
        <span className="relative">{l}</span>
      </button>
    ))}
  </div>
);

const BranchSelect = ({ value, onChange, branches }: { value: string | null; onChange: (id: string | null) => void; branches: { id: string; name: string }[] }) => (
  <select
    value={value || ''}
    onChange={e => onChange(e.target.value || null)}
    aria-label="Filial"
    className="h-11 min-w-0 px-3 rounded-[10px] border border-border bg-bg-card text-base md:text-sm font-semibold text-text-primary focus:outline-none focus:border-accent cursor-pointer"
  >
    <option value="">Barcha filiallar</option>
    {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
  </select>
);

const IconBtn = ({ label, className, onClick, children }: { label: string; className: string; onClick: () => void; children: React.ReactNode }) => (
  <button aria-label={label} title={label} onClick={onClick} className={cn('press w-11 h-11 rounded-[10px] flex items-center justify-center', className)}>{children}</button>
);

const PageBtn = ({ disabled, onClick, children }: { disabled: boolean; onClick: () => void; children: React.ReactNode }) => (
  <button disabled={disabled} onClick={onClick} className="press w-10 h-10 rounded-lg border border-border flex items-center justify-center text-text-secondary hover:bg-bg-hover disabled:opacity-40 disabled:pointer-events-none">{children}</button>
);

const EmptyRow = ({ text }: { text: string }) => <div className="py-12 text-center text-text-muted font-medium pop">{text}</div>;

const ProgressBar = ({ pct, className, warn }: { pct: number; className?: string; warn?: boolean }) => (
  <div className={cn('rounded-full bg-bg-hover overflow-hidden', className)}>
    <motion.div
      className={cn('h-full rounded-full', warn ? (pct < 70 ? 'bg-[#F79009]' : 'bg-[#12B76A]') : 'bg-accent')}
      initial={{ width: 0 }}
      animate={{ width: `${Math.min(100, pct)}%` }}
      transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1], delay: 0.15 }}
    />
  </div>
);

const Legend = () => (
  <div className="flex gap-4 text-[13px] text-text-secondary">
    <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-[3px] bg-accent" />Tushum</span>
    <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-[3px] bg-gold" />Xarajat</span>
  </div>
);

const BarChart = ({ rows, max }: { rows: { label: string; inc: number; exp: number }[]; max: number }) => {
  const ticks = [max, max * 2 / 3, max / 3, 0];
  return (
    <div className="flex gap-3 h-[150px] md:h-[240px] mb-6">
      <div className="hidden md:flex flex-col justify-between text-xs text-text-muted -my-1.5 text-right w-12 flex-none">
        {ticks.map((t, i) => <span key={i}>{t === 0 ? '0' : compact(t)}</span>)}
      </div>
      <div role="img" aria-label="Oxirgi 6 oy tushum va xarajat" className="flex-1 flex justify-around items-end gap-2 md:gap-3 border-b border-border pb-0 relative">
        {rows.map((r, i) => {
          const last = i === rows.length - 1;
          return (
            <div key={r.label} className="group relative flex-1 h-full flex flex-col items-center justify-end">
              <div className="flex gap-[3px] md:gap-1 items-end h-full w-full justify-center">
                <motion.div
                  title={`Tushum: ${money(r.inc)}`}
                  className={cn('w-3 md:w-[18px] rounded-t-[4px] md:rounded-t-[5px]', last ? 'bg-accent' : 'bg-accent/40 md:bg-accent')}
                  initial={{ height: 0 }}
                  animate={{ height: `${(r.inc / max) * 100}%` }}
                  transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1], delay: 0.1 + i * 0.06 }}
                />
                <motion.div
                  title={`Xarajat: ${money(r.exp)}`}
                  className="w-3 md:w-[18px] rounded-t-[4px] md:rounded-t-[5px] bg-gold"
                  initial={{ height: 0 }}
                  animate={{ height: `${(r.exp / max) * 100}%` }}
                  transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1], delay: 0.14 + i * 0.06 }}
                />
              </div>
              <span className={cn('absolute -bottom-6 text-xs', last ? 'font-bold text-text-primary' : 'text-text-secondary')}>{r.label}</span>
              <div className="pointer-events-none absolute bottom-full mb-1 hidden md:group-hover:block z-10 whitespace-nowrap rounded-lg border border-border bg-bg-card px-2.5 py-1.5 text-xs shadow-lg">
                <div className="text-success font-semibold">+{money(r.inc)}</div>
                <div className="text-warning font-semibold">−{money(r.exp)}</div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default SuperDashboard;
