import { useEffect, useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { IconArrowLeft, IconDownload, IconArrowDownRight, IconArrowUpRight, IconChevronRight, IconPhone } from '@tabler/icons-react';
import { useStudentStore } from '../../../store/studentStore';
import { useGroupStore } from '../../../store/groupStore';
import { usePaymentStore } from '../../../store/paymentStore';
import { useExpenseStore } from '../../../store/expenseStore';
import { useUserStore } from '../../../store/userStore';
import { useBranchStore } from '../../../store/branchStore';
import { useAuthStore } from '../../../store/authStore';
import { Modal } from '../../../components/ui/Modal';
import { Pagination } from '../../../components/ui/Pagination';
import { CountUp } from '../../../components/ui/CountUp';
import { cn } from '../../../components/ui/Button';
import { exportToExcel } from '../../../utils/exportExcel';
import { compact, money, monthKey, monthTitle } from '../../../utils/format';
import type { Group } from '../../../types';

type Tab = 'finance' | 'groups' | 'staff';
const PER_PAGE = 10;
const ROLE: Record<string, string> = { teacher: "O'qituvchi", instructor: 'Instruktor' };

const inMonth = (date: string | undefined, key: string) => {
  if (!date) return false;
  const d = new Date(date);
  return !isNaN(d.getTime()) && monthKey(d) === key;
};

export const MonthlyArchivePage = () => {
  const { monthId = '' } = useParams<{ monthId: string }>();
  const navigate = useNavigate();
  const { students, fetchStudents } = useStudentStore();
  const { groups, fetchGroups } = useGroupStore();
  const { payments, fetchPayments } = usePaymentStore();
  const { expenses, fetchExpenses } = useExpenseStore();
  const { users, fetchUsers } = useUserStore();
  const { activeBranchId } = useBranchStore();
  const user = useAuthStore(state => state.user);

  const [tab, setTab] = useState<Tab>('finance');
  const [page, setPage] = useState(1);
  const [selectedGroup, setSelectedGroup] = useState<Group | null>(null);

  useEffect(() => {
    fetchStudents();
    fetchGroups();
    fetchPayments();
    fetchExpenses();
    fetchUsers();
  }, [fetchStudents, fetchGroups, fetchPayments, fetchExpenses, fetchUsers]);

  const displayBranchId = user?.role === 'superadmin' ? activeBranchId : user?.branchId;
  const inBranch = (id?: string) => !displayBranchId || id === displayBranchId;
  const validMonth = /^\d{4}-\d{2}$/.test(monthId);

  const data = useMemo(() => {
    const mGroups = groups.filter(g => inBranch(g.branchId) && g.status === 'completed' && inMonth(g.completedAt, monthId));
    const groupIds = new Set(mGroups.map(g => g.id));
    const mPayments = payments.filter(p => inBranch(p.branchId) && inMonth(p.date, monthId));
    const mExpenses = expenses.filter(e => inBranch(e.branchId) && inMonth(e.date, monthId));

    const finance = [
      ...mPayments.map(p => {
        const s = students.find(x => x.id === p.studentId);
        return { id: `i-${p.id}`, type: 'income' as const, date: new Date(p.date), amount: Number(p.amount) || 0, title: s ? `${s.firstName} ${s.lastName}` : "To'lov", note: p.note || "O'quvchi to'lovi" };
      }),
      ...mExpenses.map(e => ({ id: `e-${e.id}`, type: 'expense' as const, date: new Date(e.date), amount: Number(e.amount) || 0, title: e.category || 'Xarajat', note: e.note || '' })),
    ].sort((a, b) => b.date.getTime() - a.date.getTime());

    const staff = users
      .filter(u => inBranch(u.branchId) && !u.isDeleted && (u.role === 'instructor' || u.role === 'teacher'))
      .map(u => ({
        ...u,
        studentCount: u.role === 'instructor'
          ? students.filter(s => s.instructorId === u.id).length
          : students.filter(s => groupIds.has(s.groupId) && mGroups.find(g => g.id === s.groupId)?.teacherId === u.id).length,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));

    const income = mPayments.reduce((s, p) => s + (Number(p.amount) || 0), 0);
    const expense = mExpenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);
    return { groups: mGroups, finance, staff, income, expense, net: income - expense };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [monthId, groups, payments, expenses, users, students, displayBranchId]);

  const title = validMonth ? monthTitle(monthId) : 'Arxiv';
  const list: unknown[] = tab === 'finance' ? data.finance : tab === 'groups' ? data.groups : data.staff;
  const totalPages = Math.max(1, Math.ceil(list.length / PER_PAGE));
  const slice = <T,>(arr: T[]) => arr.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  useEffect(() => { if (page > totalPages) setPage(totalPages); }, [page, totalPages]);

  const groupStudents = selectedGroup ? students.filter(s => s.groupId === selectedGroup.id) : [];

  const handleExport = () => {
    if (tab === 'finance') {
      exportToExcel({
        data: data.finance.map(f => ({ date: f.date.toLocaleDateString('ru-RU'), type: f.type === 'income' ? 'Tushum' : 'Xarajat', title: f.title, note: f.note, amount: f.amount })),
        columns: [
          { header: 'Sana', key: 'date' }, { header: 'Turi', key: 'type' }, { header: 'Nomi', key: 'title' },
          { header: 'Izoh', key: 'note' }, { header: 'Summa', key: 'amount' },
        ],
        fileName: `${title}_Arxiv_Moliya`,
      });
    } else if (tab === 'groups') {
      exportToExcel({
        data: data.groups.map(g => ({ name: g.name, count: students.filter(s => s.groupId === g.id).length, closed: g.completedAt ? new Date(g.completedAt).toLocaleDateString('ru-RU') : '' })),
        columns: [{ header: 'Guruh', key: 'name' }, { header: "O'quvchilar", key: 'count' }, { header: 'Yopilgan sana', key: 'closed' }],
        fileName: `${title}_Arxiv_Guruhlar`,
      });
    } else {
      exportToExcel({
        data: data.staff.map(u => ({ name: u.name, role: ROLE[u.role] || u.role, count: u.studentCount })),
        columns: [{ header: 'Ism', key: 'name' }, { header: 'Lavozim', key: 'role' }, { header: "O'quvchilar", key: 'count' }],
        fileName: `${title}_Arxiv_Xodimlar`,
      });
    }
  };

  const exportGroupStudents = () => {
    if (!selectedGroup) return;
    exportToExcel({
      data: groupStudents.map(s => ({ name: `${s.firstName} ${s.lastName}`, phone: s.phone, paid: Number(s.paidAmount), debt: Math.max(0, Number(s.coursePrice) - Number(s.paidAmount)) })),
      columns: [{ header: 'Ism Familiya', key: 'name' }, { header: 'Telefon', key: 'phone' }, { header: "To'langan", key: 'paid' }, { header: 'Qarz', key: 'debt' }],
      fileName: `${selectedGroup.name}_Oquvchilari`,
    });
  };

  const tabs: { id: Tab; label: string; count: number }[] = [
    { id: 'finance', label: 'Moliya', count: data.finance.length },
    { id: 'groups', label: 'Guruhlar', count: data.groups.length },
    { id: 'staff', label: 'Xodimlar', count: data.staff.length },
  ];

  const kpis = [
    { label: 'Tushum', value: data.income, tone: 'text-success', bg: 'bg-success/10' },
    { label: 'Xarajat', value: data.expense, tone: 'text-danger', bg: 'bg-danger/10' },
    { label: 'Sof foyda', value: data.net, tone: data.net < 0 ? 'text-danger' : 'text-accent', bg: 'bg-accent/10' },
  ];

  return (
    <div className="space-y-4 md:space-y-5">
      {/* Sarlavha */}
      <div className="flex items-start gap-2 md:gap-3 rise">
        <button
          onClick={() => navigate(`/${user?.role}/archive`)}
          aria-label="Orqaga"
          className="press flex-none w-11 h-11 -ml-2.5 md:ml-0 rounded-xl md:border md:border-border md:bg-bg-card text-text-primary hover:bg-bg-hover flex items-center justify-center"
        >
          <IconArrowLeft size={22} />
        </button>
        <div className="flex-1 min-w-0">
          <h1 className="font-display text-[26px] md:text-[28px] font-extrabold text-text-primary tracking-tight leading-tight">{title}</h1>
          <p className="text-sm md:text-[15px] text-text-secondary mt-1">Oy bo'yicha moliya, guruhlar va xodimlar</p>
        </div>
        <button
          onClick={handleExport}
          disabled={list.length === 0}
          aria-label="Excel"
          className="press flex-none w-11 h-11 md:w-auto md:px-3.5 -mr-2 md:mr-0 rounded-xl md:rounded-[10px] md:border md:border-border md:bg-bg-card text-text-primary md:text-text-secondary hover:bg-bg-hover disabled:opacity-40 flex items-center justify-center gap-2 text-sm font-semibold"
        >
          <IconDownload size={20} /> <span className="hidden md:inline">Excel</span>
        </button>
      </div>

      {/* Ko'rsatkichlar */}
      <div className="grid grid-cols-3 gap-2 md:gap-3 stagger">
        {kpis.map(k => (
          <div key={k.label} className="lift bg-bg-card border border-border rounded-[14px] p-3 md:p-4 min-w-0">
            <div className="text-xs md:text-[13px] text-text-secondary truncate">{k.label}</div>
            <div className={cn('font-display font-extrabold mt-1 tabular-nums truncate', k.tone)}>
              <span className="md:hidden text-[17px]">{compact(k.value)}</span>
              <span className="hidden md:inline text-2xl">
                <CountUp value={k.value} format={v => money(v)} /> <span className="text-sm font-semibold text-text-muted">UZS</span>
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Bo'limlar */}
      <div role="tablist" className="flex gap-1 border-b border-border overflow-x-auto no-scrollbar -mx-4 px-4 md:mx-0 md:px-0">
        {tabs.map(t => {
          const on = tab === t.id;
          return (
            <button
              key={t.id}
              role="tab"
              aria-selected={on}
              onClick={() => { setTab(t.id); setPage(1); }}
              className={cn('relative h-12 px-3.5 text-sm whitespace-nowrap transition-colors', on ? 'text-accent font-semibold' : 'text-text-secondary font-medium hover:text-text-primary')}
            >
              {t.label} <span className="opacity-80">· {t.count}</span>
              {on && <motion.span layoutId="month-archive-tab" className="absolute left-0 right-0 -bottom-px h-0.5 bg-accent rounded-full" />}
            </button>
          );
        })}
      </div>

      <div key={`${tab}-${page}`}>
        {list.length === 0 ? (
          <div className="bg-bg-card border border-border rounded-2xl py-14 text-center text-text-muted font-medium pop">
            {tab === 'finance' ? "Bu oyda moliyaviy yozuvlar yo'q" : tab === 'groups' ? "Bu oyda yopilgan guruhlar yo'q" : "Xodimlar topilmadi"}
          </div>
        ) : tab === 'finance' ? (
          <>
            {/* Mobil */}
            <ul className="md:hidden bg-bg-card rounded-[18px] px-4 py-1 stagger">
              {slice(data.finance).map(f => (
                <li key={f.id} className="flex items-center gap-3 py-3 border-b border-border/60 last:border-b-0">
                  <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center flex-none', f.type === 'income' ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger')}>
                    {f.type === 'income' ? <IconArrowDownRight size={20} /> : <IconArrowUpRight size={20} />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-[15px] text-text-primary truncate">{f.title}</div>
                    <div className="text-[13px] text-text-secondary truncate">{f.date.toLocaleDateString('ru-RU')}{f.note && ` · ${f.note}`}</div>
                  </div>
                  <div className={cn('font-bold tabular-nums whitespace-nowrap', f.type === 'income' ? 'text-success' : 'text-danger')}>
                    {f.type === 'income' ? '+' : '−'}{compact(f.amount)}
                  </div>
                </li>
              ))}
            </ul>
            {/* Desktop */}
            <section className="hidden md:block bg-bg-card border border-border rounded-2xl overflow-hidden rise">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="bg-bg-hover text-text-secondary text-[13px]">
                    <th className="px-5 py-3 text-left font-semibold">Sana</th>
                    <th className="px-3 py-3 text-left font-semibold">Turi</th>
                    <th className="px-3 py-3 text-left font-semibold">Nomi / izoh</th>
                    <th className="px-5 py-3 text-right font-semibold">Summa</th>
                  </tr>
                </thead>
                <tbody className="stagger">
                  {slice(data.finance).map(f => (
                    <tr key={f.id} className="border-t border-border/60 hover:bg-bg-hover/60 transition-colors">
                      <td className="px-5 py-3 text-text-secondary tabular-nums">{f.date.toLocaleDateString('ru-RU')}</td>
                      <td className="px-3 py-3">
                        <span className={cn('px-2 py-0.5 rounded-full text-xs font-semibold', f.type === 'income' ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger')}>
                          {f.type === 'income' ? 'Tushum' : 'Xarajat'}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-medium text-text-primary">{f.title}</div>
                        {f.note && <div className="text-[13px] text-text-secondary">{f.note}</div>}
                      </td>
                      <td className={cn('px-5 py-3 text-right font-bold tabular-nums', f.type === 'income' ? 'text-success' : 'text-danger')}>
                        {f.type === 'income' ? '+' : '−'}{money(f.amount)} UZS
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </>
        ) : tab === 'groups' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 md:gap-4 stagger">
            {slice(data.groups).map(g => {
              const count = students.filter(s => s.groupId === g.id).length;
              const teacher = users.find(u => u.id === g.teacherId);
              return (
                <button key={g.id} onClick={() => setSelectedGroup(g)} className="press lift text-left bg-bg-card border border-border rounded-2xl p-4 flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="font-display font-bold text-[17px] text-text-primary truncate">{g.name}</div>
                    <div className="text-[13px] text-text-secondary truncate">{teacher?.name || "O'qituvchi yo'q"} · {count} o'quvchi</div>
                  </div>
                  <IconChevronRight size={20} className="text-text-muted flex-none" />
                </button>
              );
            })}
          </div>
        ) : (
          <ul className="bg-bg-card border border-border rounded-2xl px-4 py-1 stagger">
            {slice(data.staff).map(u => (
              <li key={u.id} className="flex items-center gap-3 py-3 border-b border-border/60 last:border-b-0">
                <div className="w-10 h-10 rounded-full bg-accent/10 text-accent flex items-center justify-center font-semibold text-sm flex-none">
                  {u.name.split(' ').map(p => p[0]).slice(0, 2).join('').toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-text-primary truncate">{u.name}</div>
                  <div className="text-[13px] text-text-secondary">{ROLE[u.role] || u.role}</div>
                </div>
                <div className="text-right">
                  <div className="font-bold text-text-primary tabular-nums">{u.studentCount}</div>
                  <div className="text-xs text-text-secondary">o'quvchi</div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {list.length > PER_PAGE && (
        <div className="flex justify-center">
          <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
        </div>
      )}

      <Modal size="4xl" isOpen={!!selectedGroup} onClose={() => setSelectedGroup(null)} title={`${selectedGroup?.name || ''} o'quvchilari`}>
        <div className="space-y-4">
          {groupStudents.length === 0 ? (
            <p className="text-center py-6 text-text-muted">Bu guruhda o'quvchilar yo'q</p>
          ) : (
            <ul className="max-h-[60vh] overflow-y-auto -mx-1 px-1 stagger">
              {groupStudents.map(s => (
                <li key={s.id} className="flex items-center gap-3 py-3 border-b border-border/60 last:border-b-0">
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-text-primary truncate">{s.firstName} {s.lastName}</div>
                    <a href={`tel:${s.phone}`} className="text-[13px] text-text-secondary inline-flex items-center gap-1 hover:text-accent">
                      <IconPhone size={14} />{s.phone}
                    </a>
                  </div>
                  <div className="text-right">
                    <div className="font-semibold text-success tabular-nums">{money(Number(s.paidAmount))}</div>
                    <div className="text-xs text-text-secondary">to'langan</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-col-reverse sm:flex-row sm:justify-between gap-2 pt-2">
            <button onClick={() => setSelectedGroup(null)} className="press h-11 px-4 rounded-xl border border-border font-semibold text-text-secondary hover:bg-bg-hover">Yopish</button>
            <button onClick={exportGroupStudents} disabled={groupStudents.length === 0} className="press h-11 px-4 rounded-xl bg-success text-white font-semibold flex items-center justify-center gap-2 disabled:opacity-50">
              <IconDownload size={18} /> Excel
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default MonthlyArchivePage;
