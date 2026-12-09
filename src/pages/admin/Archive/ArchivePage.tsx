import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { IconArchive, IconChevronRight, IconDownload, IconRestore, IconTrash, IconBuilding, IconUser } from '@tabler/icons-react';
import { useStudentStore } from '../../../store/studentStore';
import { useGroupStore } from '../../../store/groupStore';
import { usePaymentStore } from '../../../store/paymentStore';
import { useExpenseStore } from '../../../store/expenseStore';
import { useUserStore } from '../../../store/userStore';
import { useBranchStore } from '../../../store/branchStore';
import { useAuthStore } from '../../../store/authStore';
import { ConfirmModal } from '../../../components/ui/ConfirmModal';
import { cn } from '../../../components/ui/Button';
import { exportToExcel } from '../../../utils/exportExcel';
import { compact, money, monthKey, monthTitle } from '../../../utils/format';

type Tab = 'months' | 'groups' | 'deleted';

const inMonth = (date: string | undefined, key: string) => {
  if (!date) return false;
  const d = new Date(date);
  return !isNaN(d.getTime()) && monthKey(d) === key;
};

export const ArchivePage = () => {
  const navigate = useNavigate();
  const { students, fetchStudents } = useStudentStore();
  const { groups, fetchGroups } = useGroupStore();
  const { payments, fetchPayments } = usePaymentStore();
  const { expenses, fetchExpenses } = useExpenseStore();
  const { users, fetchUsers } = useUserStore();
  const { activeBranchId, branches, fetchBranches } = useBranchStore();
  const user = useAuthStore(state => state.user);
  const [tab, setTab] = useState<Tab>('months');

  useEffect(() => {
    fetchStudents();
    fetchGroups();
    fetchPayments();
    fetchExpenses();
    fetchUsers();
    fetchBranches();
  }, [fetchStudents, fetchGroups, fetchPayments, fetchExpenses, fetchUsers, fetchBranches]);

  const displayBranchId = user?.role === 'superadmin' ? activeBranchId : user?.branchId;
  const base = `/${user?.role}`;

  const inScope = (branchId?: string) => {
    if (displayBranchId) return branchId === displayBranchId;
    const b = branches.find(x => x.id === branchId);
    return b ? !b.isDeleted : true;
  };

  const closedGroups = useMemo(
    () => groups
      .filter(g => g.status === 'completed' && inScope(g.branchId))
      .sort((a, b) => new Date(b.completedAt || 0).getTime() - new Date(a.completedAt || 0).getTime()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [groups, displayBranchId, branches]
  );

  const months = useMemo(() => {
    const p = payments.filter(x => inScope(x.branchId));
    const e = expenses.filter(x => inScope(x.branchId));
    const s = students.filter(x => inScope(x.branchId));
    const current = monthKey(new Date());

    const keys = new Set<string>([current]);
    [...p.map(x => x.date), ...e.map(x => x.date), ...closedGroups.map(g => g.completedAt)].forEach(d => {
      if (!d) return;
      const dt = new Date(d);
      if (!isNaN(dt.getTime())) keys.add(monthKey(dt));
    });

    return Array.from(keys).sort((a, b) => b.localeCompare(a)).map(key => {
      const inc = p.filter(x => inMonth(x.date, key)).reduce((sum, x) => sum + (Number(x.amount) || 0), 0);
      const exp = e.filter(x => inMonth(x.date, key)).reduce((sum, x) => sum + (Number(x.amount) || 0), 0);
      const closedIds = new Set(closedGroups.filter(g => inMonth(g.completedAt, key)).map(g => g.id));
      return {
        key,
        title: monthTitle(key),
        current: key === current,
        inc,
        exp,
        net: inc - exp,
        newStudents: s.filter(x => inMonth(x.createdAt, key)).length,
        graduated: s.filter(x => closedIds.has(x.groupId)).length,
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payments, expenses, students, closedGroups, displayBranchId, branches]);

  const deletedBranches = branches.filter(b => b.isDeleted);
  const deletedUsers = users.filter(u => u.isDeleted && (!displayBranchId || u.branchId === displayBranchId));
  const deletedCount = (user?.role === 'superadmin' ? deletedBranches.length : 0) + deletedUsers.length;

  const exportMonths = () => exportToExcel({
    data: months.map(m => ({ ...m, inc: money(m.inc), exp: money(m.exp), net: money(m.net) })),
    columns: [
      { header: 'Oy', key: 'title' },
      { header: 'Tushum', key: 'inc' },
      { header: 'Xarajat', key: 'exp' },
      { header: 'Sof foyda', key: 'net' },
      { header: "Yangi o'quvchi", key: 'newStudents' },
      { header: 'Bitirgan', key: 'graduated' },
    ],
    fileName: 'Arxiv_Oylik',
    sheetName: 'Arxiv',
  });

  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: 'months', label: 'Oylik hisobotlar' },
    { id: 'groups', label: 'Yopilgan guruhlar', count: closedGroups.length },
    { id: 'deleted', label: "O'chirilganlar", count: deletedCount },
  ];

  return (
    <div className="space-y-4 md:space-y-5">
      <div className="flex items-start justify-between gap-3 rise">
        <div>
          <h1 className="font-display text-[26px] md:text-[28px] font-extrabold text-text-primary tracking-tight leading-tight">Arxiv</h1>
          <p className="text-sm md:text-[15px] text-text-secondary mt-1">
            <span className="md:hidden">Oylar bo'yicha moliya va bitiruvchilar</span>
            <span className="hidden md:inline">Yopilgan oylar, bitirgan guruhlar va o'chirilgan ma'lumotlar</span>
          </p>
        </div>
        <button
          onClick={exportMonths}
          aria-label="Yuklab olish"
          className="press flex-none w-11 h-11 md:w-auto md:px-3.5 -mr-2 md:mr-0 rounded-xl md:rounded-[10px] md:border md:border-border md:bg-bg-card text-text-primary md:text-text-secondary hover:bg-bg-hover flex items-center justify-center gap-2 text-sm font-semibold"
        >
          <IconDownload size={20} /> <span className="hidden md:inline">Excel</span>
        </button>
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
              onClick={() => setTab(t.id)}
              className={cn(
                'relative h-12 px-3.5 text-sm whitespace-nowrap transition-colors',
                on ? 'text-accent font-semibold' : 'text-text-secondary font-medium hover:text-text-primary'
              )}
            >
              {t.label}{t.count !== undefined && <span className="ml-1 opacity-80">· {t.count}</span>}
              {on && <motion.span layoutId="archive-tab" className="absolute left-0 right-0 -bottom-px h-0.5 bg-accent rounded-full" />}
            </button>
          );
        })}
      </div>

      <div key={tab}>
        {tab === 'months' && (
          <>
            {/* Mobil kartalar */}
            <div className="md:hidden flex flex-col gap-3.5 stagger">
              {months.map(m => (
                <button
                  key={m.key}
                  onClick={() => navigate(`${base}/archive/${m.key}`)}
                  className={cn(
                    'press text-left bg-bg-card rounded-[18px] p-4 flex flex-col gap-3 border-[1.5px]',
                    m.current ? 'border-accent' : 'border-transparent'
                  )}
                >
                  <div className="flex justify-between items-center">
                    <strong className="font-display text-[17px] text-text-primary">{m.title}</strong>
                    <span className={cn(
                      'px-2.5 py-0.5 rounded-full text-xs font-semibold',
                      m.current ? 'bg-accent/10 text-accent' : 'bg-bg-hover text-text-secondary'
                    )}>{m.current ? 'Joriy oy' : 'Yopilgan'}</span>
                  </div>
                  <div className="flex justify-between items-end gap-2">
                    <div>
                      <div className="text-xs text-text-secondary">Sof foyda</div>
                      <div className={cn('font-display text-[22px] font-extrabold', m.net < 0 ? 'text-danger' : 'text-text-primary')}>{compact(m.net)}</div>
                    </div>
                    <div className="text-right text-[13px] text-text-secondary leading-relaxed">
                      <div>Tushum <strong className="text-text-primary">{compact(m.inc)}</strong></div>
                      <div>Xarajat <strong className="text-text-primary">{compact(m.exp)}</strong></div>
                    </div>
                  </div>
                  <div className="flex gap-4 text-[13px] text-text-secondary pt-2.5 border-t border-border/60">
                    <span>Yangi <strong className="text-text-primary">{m.newStudents}</strong></span>
                    <span>Bitirdi <strong className="text-text-primary">{m.graduated}</strong></span>
                  </div>
                </button>
              ))}
            </div>

            {/* Desktop jadval */}
            <section className="hidden md:block bg-bg-card border border-border rounded-2xl overflow-hidden rise">
              <div className="overflow-x-auto overflow-y-hidden">
                <table className="w-full min-w-[820px] border-collapse text-sm">
                  <thead>
                    <tr className="bg-bg-hover text-text-secondary text-[13px]">
                      <th className="px-5 py-3 text-left font-semibold">Oy</th>
                      <th className="px-3 py-3 text-right font-semibold">Tushum</th>
                      <th className="px-3 py-3 text-right font-semibold">Xarajat</th>
                      <th className="px-3 py-3 text-right font-semibold">Sof foyda</th>
                      <th className="px-3 py-3 text-right font-semibold">Yangi o'quvchi</th>
                      <th className="px-3 py-3 text-right font-semibold">Bitirgan</th>
                      <th className="px-5 py-3 text-right font-semibold">Hisobot</th>
                    </tr>
                  </thead>
                  <tbody className="stagger">
                    {months.map(m => (
                      <tr key={m.key} className="border-t border-border/60 hover:bg-bg-hover/60 transition-colors">
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-text-primary">{m.title}</span>
                            {m.current && <span className="px-2 py-0.5 rounded-full bg-accent/10 text-accent text-xs font-semibold">Joriy oy</span>}
                          </div>
                        </td>
                        <td className="px-3 py-3.5 text-right tabular-nums text-success font-semibold">{money(m.inc)}</td>
                        <td className="px-3 py-3.5 text-right tabular-nums text-danger">{money(m.exp)}</td>
                        <td className={cn('px-3 py-3.5 text-right tabular-nums font-bold', m.net < 0 ? 'text-danger' : 'text-text-primary')}>{money(m.net)}</td>
                        <td className="px-3 py-3.5 text-right text-text-primary">{m.newStudents}</td>
                        <td className="px-3 py-3.5 text-right text-text-primary">{m.graduated}</td>
                        <td className="px-5 py-3.5 text-right">
                          <button
                            onClick={() => navigate(`${base}/archive/${m.key}`)}
                            className="press h-9 px-3 rounded-lg border border-border text-[13px] font-semibold text-text-secondary hover:bg-bg-hover inline-flex items-center gap-1"
                          >
                            Ochish <IconChevronRight size={16} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}

        {tab === 'groups' && (
          closedGroups.length === 0 ? (
            <Empty text="Hali yopilgan guruhlar yo'q" />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 md:gap-4 stagger">
              {closedGroups.map(g => {
                const count = students.filter(s => s.groupId === g.id).length;
                const teacher = users.find(u => u.id === g.teacherId);
                return (
                  <button
                    key={g.id}
                    onClick={() => navigate(`${base}/groups/${g.id}`)}
                    className="press lift text-left bg-bg-card border border-border rounded-2xl p-4 flex flex-col gap-3"
                  >
                    <div className="flex justify-between items-start gap-2">
                      <div className="min-w-0">
                        <div className="font-display font-bold text-[17px] text-text-primary truncate">{g.name}</div>
                        <div className="text-[13px] text-text-secondary truncate">{teacher?.name || "O'qituvchi yo'q"}</div>
                      </div>
                      <span className="flex-none px-2.5 py-0.5 rounded-full bg-success/10 text-success text-xs font-semibold">Tugatilgan</span>
                    </div>
                    <div className="flex gap-4 text-[13px] text-text-secondary pt-2.5 border-t border-border/60">
                      <span>Bitirdi <strong className="text-text-primary">{count}</strong></span>
                      {g.completedAt && <span>Yopilgan <strong className="text-text-primary">{new Date(g.completedAt).toLocaleDateString('ru-RU')}</strong></span>}
                    </div>
                  </button>
                );
              })}
            </div>
          )
        )}

        {tab === 'deleted' && <DeletedItems showBranches={user?.role === 'superadmin'} deletedUsers={deletedUsers} />}
      </div>
    </div>
  );
};

const Empty = ({ text }: { text: string }) => (
  <div className="bg-bg-card border border-border rounded-2xl py-14 flex flex-col items-center text-text-muted pop">
    <IconArchive size={44} stroke={1.5} className="opacity-40 mb-3" />
    <p className="font-medium">{text}</p>
  </div>
);

type Pending = { kind: 'restore' | 'delete'; target: 'branch' | 'user'; id: string; name: string } | null;

const DeletedItems = ({ showBranches, deletedUsers }: { showBranches: boolean; deletedUsers: ReturnType<typeof useUserStore.getState>['users'] }) => {
  const { branches, updateBranch, hardDeleteBranch } = useBranchStore();
  const { updateUser, hardDeleteUser } = useUserStore();
  const [pending, setPending] = useState<Pending>(null);
  const deletedBranches = showBranches ? branches.filter(b => b.isDeleted) : [];

  const confirm = async () => {
    if (!pending) return;
    const { kind, target, id } = pending;
    setPending(null);
    if (target === 'branch') {
      if (kind === 'restore') await updateBranch(id, { isDeleted: false });
      else await hardDeleteBranch(id);
    } else {
      if (kind === 'restore') await updateUser(id, { isDeleted: false, isActive: true });
      else await hardDeleteUser(id);
    }
  };

  const message = !pending ? '' :
    pending.kind === 'restore'
      ? `«${pending.name}» qayta tiklansinmi?`
      : pending.target === 'branch'
        ? `«${pending.name}» filiali butunlay o'chiriladi. Unga tegishli guruhlar, to'lovlar, xarajatlar va o'quvchilar ham yo'q qilinadi. Bu amalni qaytarib bo'lmaydi!`
        : `«${pending.name}» butunlay o'chiriladi. Bu amalni qaytarib bo'lmaydi!`;

  if (deletedBranches.length === 0 && deletedUsers.length === 0) return <Empty text="O'chirilgan ma'lumotlar yo'q" />;

  const Row = ({ icon, title, sub, target, id }: { icon: React.ReactNode; title: string; sub?: string; target: 'branch' | 'user'; id: string }) => (
    <li className="flex items-center gap-3 py-3 border-b border-border/60 last:border-b-0">
      <div className="w-10 h-10 rounded-xl bg-bg-hover text-text-secondary flex items-center justify-center flex-none">{icon}</div>
      <div className="flex-1 min-w-0">
        <div className="font-semibold text-text-primary truncate">{title}</div>
        {sub && <div className="text-[13px] text-text-secondary truncate">{sub}</div>}
      </div>
      <button
        onClick={() => setPending({ kind: 'restore', target, id, name: title })}
        aria-label="Tiklash"
        className="press h-11 w-11 md:w-auto md:px-3 rounded-xl text-accent hover:bg-accent/10 flex items-center justify-center gap-1.5 text-sm font-semibold"
      >
        <IconRestore size={19} /><span className="hidden md:inline">Tiklash</span>
      </button>
      <button
        onClick={() => setPending({ kind: 'delete', target, id, name: title })}
        aria-label="Butunlay o'chirish"
        className="press h-11 w-11 md:w-auto md:px-3 rounded-xl text-danger hover:bg-danger/10 flex items-center justify-center gap-1.5 text-sm font-semibold"
      >
        <IconTrash size={19} /><span className="hidden md:inline">O'chirish</span>
      </button>
    </li>
  );

  const ROLE: Record<string, string> = { admin: 'Admin', teacher: "O'qituvchi", instructor: 'Instruktor', superadmin: 'Superadmin' };

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 stagger">
        {deletedBranches.length > 0 && (
          <section className="bg-bg-card border border-border rounded-2xl px-4 py-2">
            <h4 className="font-semibold text-text-primary pt-2 pb-1">Filiallar</h4>
            <ul>{deletedBranches.map(b => <Row key={b.id} icon={<IconBuilding size={20} />} title={b.name} target="branch" id={b.id} />)}</ul>
          </section>
        )}
        {deletedUsers.length > 0 && (
          <section className="bg-bg-card border border-border rounded-2xl px-4 py-2">
            <h4 className="font-semibold text-text-primary pt-2 pb-1">Xodimlar</h4>
            <ul>{deletedUsers.map(u => <Row key={u.id} icon={<IconUser size={20} />} title={u.name} sub={`${ROLE[u.role] || u.role}${u.phone ? ' · ' + u.phone : ''}`} target="user" id={u.id} />)}</ul>
          </section>
        )}
      </div>
      <ConfirmModal isOpen={!!pending} message={message} onClose={() => setPending(null)} onConfirm={confirm} />
    </>
  );
};

export default ArchivePage;
