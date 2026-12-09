import React from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { IconPlus, IconBuildingCommunity, IconChevronRight, IconSearch, IconX } from '@tabler/icons-react';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { Input } from '../../components/ui/Input';
import { CountUp } from '../../components/ui/CountUp';
import { useBranchStore } from '../../store/branchStore';
import { useStudentStore } from '../../store/studentStore';
import { useGroupStore } from '../../store/groupStore';
import { useUserStore } from '../../store/userStore';
import { usePaymentStore } from '../../store/paymentStore';
import { initials } from '../../components/layout/navConfig';
import { cn } from '../../components/ui/Button';
import { compact, money, UZ_MONTHS } from '../../utils/format';
import { useForm as useRHForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';

const branchSchema = z.object({
  name: z.string().min(3, 'Filial nomi kiritilishi shart'),
  address: z.string().min(5, 'Manzil kiritilishi shart'),
});
type BranchForm = z.infer<typeof branchSchema>;

export const BranchesPage = () => {
  const { branches, fetchBranches, addBranch } = useBranchStore();
  const { students, fetchStudents } = useStudentStore();
  const { groups, fetchGroups } = useGroupStore();
  const { users, fetchUsers } = useUserStore();
  const { payments, fetchPayments } = usePaymentStore();
  const [isModalOpen, setModalOpen] = React.useState(false);
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const navigate = useNavigate();

  const { register, handleSubmit, reset, formState: { errors } } = useRHForm<BranchForm>({ resolver: zodResolver(branchSchema) });

  React.useEffect(() => {
    fetchBranches(); fetchStudents(); fetchGroups(); fetchUsers(); fetchPayments();
  }, [fetchBranches, fetchStudents, fetchGroups, fetchUsers, fetchPayments]);

  const onSubmit = (data: BranchForm) => {
    addBranch({ name: data.name, address: data.address });
    setModalOpen(false);
    reset();
  };

  const now = new Date();
  const monthName = UZ_MONTHS[now.getMonth()];

  const rows = branches
    .filter(b => !b.isDeleted)
    .map(b => {
      const st = students.filter(s => s.branchId === b.id && s.status !== 'completed');
      const price = st.reduce((s, x) => s + (Number(x.coursePrice) || 0), 0);
      const paid = st.reduce((s, x) => s + (Number(x.paidAmount) || 0), 0);
      const admin = users.find(u => u.role === 'admin' && u.branchId === b.id && !u.isDeleted);
      return {
        ...b,
        students: st.length,
        groups: groups.filter(g => g.branchId === b.id && g.status !== 'completed').length,
        staff: users.filter(u => u.branchId === b.id && !u.isDeleted).length,
        debtors: st.filter(s => Number(s.coursePrice) - Number(s.paidAmount) > 0).length,
        income: payments
          .filter(p => p.branchId === b.id)
          .filter(p => { const d = new Date(p.date); return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth(); })
          .reduce((s, p) => s + (Number(p.amount) || 0), 0),
        pct: price > 0 ? Math.round((paid / price) * 100) : 0,
        admin,
      };
    })
    .filter(b => !query.trim() || `${b.name} ${b.address}`.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name));

  const totalStudents = rows.reduce((s, b) => s + b.students, 0);

  return (
    <div className="space-y-4 md:space-y-6">
      <div className="flex justify-between items-start md:items-end gap-3 rise">
        <div className="min-w-0">
          <h1 className="font-display text-[26px] md:text-[28px] font-extrabold text-text-primary tracking-tight leading-tight">Filiallar</h1>
          <p className="text-sm md:text-[15px] text-text-secondary mt-1">{rows.length} ta faol filial · {totalStudents} o'quvchi</p>
        </div>
        <button onClick={() => setSearchOpen(o => !o)} aria-label="Qidirish" className="md:hidden press w-11 h-11 -mr-2 rounded-xl flex items-center justify-center text-text-primary hover:bg-bg-hover">
          {searchOpen ? <IconX size={22} /> : <IconSearch size={22} />}
        </button>
        <Button className="hidden md:inline-flex gap-2" onClick={() => setModalOpen(true)}>
          <IconPlus size={18} /> Filial qo'shish
        </Button>
      </div>

      {(searchOpen || query) && (
        <div className="relative md:max-w-sm fade">
          <IconSearch size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
          <input autoFocus value={query} onChange={e => setQuery(e.target.value)} placeholder="Filial nomi yoki manzil"
            className="w-full h-11 pl-10 pr-3 rounded-[10px] border border-border bg-bg-card text-base md:text-sm text-text-primary focus:outline-none focus:border-accent" />
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-[repeat(auto-fill,minmax(340px,1fr))] gap-3.5 md:gap-5 stagger">
        {rows.map(b => (
          <article
            key={b.id}
            onClick={() => navigate(`/superadmin/branches/${b.id}`)}
            className="lift press cursor-pointer bg-bg-card md:border md:border-border rounded-[18px] md:rounded-2xl p-4 md:p-5 flex flex-col gap-3.5 md:gap-[18px]"
          >
            <div className="flex gap-3 items-start">
              <div className="hidden md:flex w-12 h-12 rounded-xl bg-accent/10 text-accent items-center justify-center flex-none">
                <IconBuildingCommunity size={24} stroke={1.8} />
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="font-display text-lg font-extrabold md:font-bold text-text-primary truncate">{b.name}</h2>
                <div className="text-[13px] text-text-secondary mt-0.5 truncate">{b.address}</div>
              </div>
              <IconChevronRight size={18} className="text-text-muted flex-none mt-1" />
            </div>

            <div className="grid grid-cols-3 md:grid-cols-4 gap-2">
              <Stat label="O'quvchi" value={b.students} />
              <Stat label="Guruh" value={b.groups} />
              <Stat label="Xodim" value={b.staff} className="hidden md:block" />
              <Stat label="Qarzdor" value={b.debtors} danger />
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between gap-2 text-[13px]">
                <span className="text-text-secondary truncate">{monthName} tushumi · intizom {b.pct}%</span>
                <strong className="tabular-nums text-text-primary whitespace-nowrap">
                  <span className="md:hidden">{compact(b.income)}</span><span className="hidden md:inline">{money(b.income)}</span>
                </strong>
              </div>
              <div className="h-2 rounded-full bg-bg-hover overflow-hidden">
                <motion.div
                  className={cn('h-full rounded-full', b.pct < 70 ? 'bg-[#F79009]' : 'bg-accent')}
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.min(100, b.pct)}%` }}
                  transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1], delay: 0.2 }}
                />
              </div>
            </div>

            <div className="flex items-center gap-2.5 pt-3 md:pt-3.5 border-t border-border/60">
              <span className={cn('w-8 h-8 md:w-7 md:h-7 rounded-full flex-none flex items-center justify-center text-xs font-bold',
                b.admin ? 'bg-accent/10 text-accent' : 'bg-bg-hover text-text-muted')}>
                {b.admin ? initials(b.admin.name) : '—'}
              </span>
              <span className="text-sm md:text-[13px] text-text-secondary flex-1 truncate">{b.admin?.name || 'Admin tayinlanmagan'}</span>
              <span className="md:hidden text-xs text-text-muted">Admin</span>
              <span className="hidden md:inline text-sm font-semibold text-accent">Ochish →</span>
            </div>
          </article>
        ))}

        <button
          onClick={() => setModalOpen(true)}
          className="hidden md:flex press min-h-[300px] border-2 border-dashed border-border rounded-2xl flex-col items-center justify-center gap-2.5 text-[15px] font-semibold text-text-secondary hover:border-accent/50 hover:text-accent transition-colors"
        >
          <span className="w-12 h-12 rounded-full bg-bg-card border border-border flex items-center justify-center text-accent"><IconPlus size={22} /></span>
          Yangi filial ochish
        </button>
      </div>

      {rows.length === 0 && (
        <div className="bg-bg-card rounded-2xl py-14 text-center text-text-muted font-medium pop">
          {query ? 'Hech narsa topilmadi' : "Hali filiallar yo'q"}
        </div>
      )}

      <button
        onClick={() => setModalOpen(true)}
        className="md:hidden press fixed right-4 bottom-[88px] z-30 h-[52px] pl-4 pr-5 rounded-2xl bg-accent text-white font-bold flex items-center gap-2 shadow-[0_8px_20px_rgba(29,78,216,.35)] pop"
      >
        <IconPlus size={20} stroke={2.4} /> Filial
      </button>

      <Modal isOpen={isModalOpen} onClose={() => setModalOpen(false)} title="Yangi filial qo'shish">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input label="Filial nomi" placeholder="Masalan: Yunusobod filiali" error={errors.name?.message} {...register('name')} />
          <Input label="Manzil" placeholder="Masalan: Toshkent sh. Yunusobod tumani" error={errors.address?.message} {...register('address')} />
          <div className="flex justify-end gap-3 mt-6">
            <Button variant="outline" type="button" onClick={() => setModalOpen(false)}>Bekor qilish</Button>
            <Button type="submit">Qo'shish</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

const Stat = ({ label, value, danger, className }: { label: string; value: number; danger?: boolean; className?: string }) => (
  <div className={cn('rounded-xl md:rounded-[10px] p-2.5', danger ? 'bg-danger/10' : 'bg-bg-hover/70', className)}>
    <div className={cn('text-xs hidden md:block', danger ? 'text-danger' : 'text-text-secondary')}>{label}</div>
    <div className={cn('font-extrabold md:font-bold text-lg md:mt-0.5 tabular-nums', danger ? 'text-danger' : 'text-text-primary')}><CountUp value={value} /></div>
    <div className={cn('text-xs md:hidden lowercase', danger ? 'text-danger' : 'text-text-secondary')}>{label}</div>
  </div>
);

export default BranchesPage;
