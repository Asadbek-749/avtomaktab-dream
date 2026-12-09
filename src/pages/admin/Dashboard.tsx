import { UZ_MONTHS } from '../../utils/format';
import React, { useEffect, useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent } from '../../components/ui/Card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../components/ui/Table';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, Legend,
  PieChart, Pie, Cell
} from 'recharts';
import { useStudentStore } from '../../store/studentStore';
import { usePaymentStore } from '../../store/paymentStore';
import { useExpenseStore } from '../../store/expenseStore';
import { useUserStore } from '../../store/userStore';
import { useGroupStore } from '../../store/groupStore';
import { useAuthStore } from '../../store/authStore';
import { 
  IconWallet, IconTrendingUp, IconTrendingDown, IconAlertCircle, 
  IconDownload, IconCalendar, IconPlus, IconCheck, IconSearch,
  IconUsers, IconShield, IconBooks, IconChevronDown, IconChevronRight, IconTrash, IconPhone
} from '@tabler/icons-react';
import { exportToExcel } from '../../utils/exportExcel';
import { cn, Button } from '../../components/ui/Button';
import { CountUp } from '../../components/ui/CountUp';
import { Modal } from '../../components/ui/Modal';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { ExpenseForm } from '../superadmin/ExpenseForm';
import { DataListModal } from '../superadmin/DataListModal';

const PIE_COLORS = ['#1D4ED8', '#7A5AF8', '#F04438', '#FDB022', '#12B76A', '#14286B', '#0BA5EC', '#EE46BC'];

type KpiTone = 'success' | 'danger' | 'accent' | 'warning';
const KPI_TONE: Record<KpiTone, string> = {
  success: 'bg-success/10 text-success',
  danger: 'bg-danger/10 text-danger',
  accent: 'bg-accent-bg text-accent',
  warning: 'bg-warning/10 text-warning',
};
const Kpi: React.FC<{ label: string; value: number; tone: KpiTone; icon: React.ElementType; onClick?: () => void; children?: React.ReactNode }> = ({ label, value, tone, icon: Icon, onClick, children }) => {
  const Tag: any = onClick ? 'button' : 'div';
  return (
    <Tag type={onClick ? 'button' : undefined} onClick={onClick} className="lift press text-left bg-bg-card border border-border rounded-2xl p-3.5 md:p-5 flex flex-col min-w-0 hover:border-accent/30">
      <div className="flex items-center gap-2">
        <span className={cn('w-8 h-8 md:w-9 md:h-9 rounded-lg flex items-center justify-center flex-shrink-0', KPI_TONE[tone])}>
          <Icon size={18} />
        </span>
        <span className="text-xs md:text-sm font-semibold text-text-secondary truncate">{label}</span>
      </div>
      <div className={cn('mt-3 text-lg md:text-[26px] font-extrabold tabular leading-tight break-all', tone === 'accent' ? 'text-text-primary' : KPI_TONE[tone].split(' ')[1])}>
        <CountUp value={value} /> <span className="text-xs md:text-sm font-semibold text-text-muted">UZS</span>
      </div>
      {children}
    </Tag>
  );
};

export const AdminDashboard = () => {
  const { students, fetchStudents } = useStudentStore();
  const { groups, fetchGroups } = useGroupStore();
  const { payments, fetchPayments, deletePayment } = usePaymentStore();
  const { expenses, fetchExpenses, deleteExpense } = useExpenseStore();
  const { users, fetchUsers } = useUserStore();
  const user = useAuthStore(state => state.user);

  const [activeTab, setActiveTab] = useState<'overview' | 'income' | 'expense' | 'debt'>('overview');
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | 'week' | 'month' | 'last_month' | 'year' | 'custom'>('all');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  
  const [isExpenseModalOpen, setExpenseModalOpen] = useState(false);
  const [activeListModal, setActiveListModal] = useState<'students' | 'groups' | 'employees' | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  
  // Admin specific modales
  const [addPaymentModalOpen, setAddPaymentModalOpen] = useState(false);
  const [selectedGroupId, setSelectedGroupId] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [paymentAmount, setPaymentAmount] = useState<number | ''>('');

  // Delete confirm modal
  const [deleteConfirm, setDeleteConfirm] = useState<{isOpen: boolean, id: string, type: 'income'|'expense'}>({isOpen: false, id: '', type: 'income'});

  useEffect(() => {
    fetchStudents();
    fetchGroups();
    fetchPayments();
    fetchExpenses();
    fetchUsers();
  }, [fetchStudents, fetchGroups, fetchPayments, fetchExpenses, fetchUsers]);

  const effectiveBranchId = user?.branchId;
  const today = new Date().toISOString().split('T')[0];

  const handleAddPaymentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudentId || !paymentAmount || !user) return;
    
    const amount = Number(paymentAmount);
    const student = students.find(s => s.id === selectedStudentId);
    
    if (student) {
      const debt = student.coursePrice - student.paidAmount;
      if (amount > debt) {
        alert(`Kiritilgan summa qarz miqdoridan (${debt.toLocaleString()} so'm) oshmasligi kerak!`);
        return;
      }
      
      usePaymentStore.getState().addPayment({
        studentId: student.id,
        amount: amount,
        date: new Date().toISOString(),
        note: 'Dars uchun to\'lov',
        branchId: student.branchId,
        addedBy: user.id,
        method: 'naqd'
      }, user.name);
      
      setAddPaymentModalOpen(false);
      setSelectedStudentId('');
      setSelectedGroupId('');
      setPaymentAmount('');
    }
  };

  const handleDeleteTransaction = (id: string, type: 'income' | 'expense') => {
    setDeleteConfirm({ isOpen: true, id, type });
  };

  const confirmDelete = async () => {
    const { id, type } = deleteConfirm;
    try {
      if (type === 'income') {
        await deletePayment(id);
      } else {
        await deleteExpense(id);
      }
      setDeleteConfirm({ isOpen: false, id: '', type: 'income' });
    } catch (err) {
      console.error(err);
      alert("Xatolik yuz berdi");
    }
  };

  const filterByDate = (dateStr: string) => {
    if (dateFilter === 'all') return true;
    
    const date = new Date(dateStr);
    const dateToday = new Date();
    dateToday.setHours(0,0,0,0);
    
    if (dateFilter === 'today') {
      return date >= dateToday;
    }
    if (dateFilter === 'week') {
      const weekAgo = new Date(dateToday);
      weekAgo.setDate(weekAgo.getDate() - 7);
      return date >= weekAgo;
    }
    if (dateFilter === 'month') {
      return date.getMonth() === dateToday.getMonth() && date.getFullYear() === dateToday.getFullYear();
    }
    if (dateFilter === 'last_month') {
      const lastMonth = new Date(dateToday);
      lastMonth.setMonth(lastMonth.getMonth() - 1);
      return date.getMonth() === lastMonth.getMonth() && date.getFullYear() === lastMonth.getFullYear();
    }
    if (dateFilter === 'year') {
      return date.getFullYear() === dateToday.getFullYear();
    }
    if (dateFilter === 'custom') {
      if (!customStartDate && !customEndDate) return true;
      if (customStartDate && customEndDate) {
        const start = new Date(customStartDate);
        start.setHours(0,0,0,0);
        const end = new Date(customEndDate);
        end.setHours(23,59,59,999);
        return date >= start && date <= end;
      }
      if (customStartDate) {
        const start = new Date(customStartDate);
        start.setHours(0,0,0,0);
        return date >= start;
      }
      if (customEndDate) {
        const end = new Date(customEndDate);
        end.setHours(23,59,59,999);
        return date <= end;
      }
    }
    return true;
  };

  const displayStudents = students.filter(s => {
    if (s.status === 'completed') return false;
    if (s.groupId) {
      const g = groups.find(grp => grp.id === s.groupId);
      if (g && g.status === 'completed') return false;
    }
    if (effectiveBranchId && s.branchId !== effectiveBranchId) return false;
    return true;
  });

  const displayGroups = groups.filter(g => {
    if (g.status === 'completed') return false;
    if (effectiveBranchId && g.branchId !== effectiveBranchId) return false;
    return true;
  });

  const displayPayments = payments.filter(p => {
    if (effectiveBranchId && p.branchId !== effectiveBranchId) return false;
    if (!filterByDate(p.date)) return false;
    return true;
  });

  const displayExpenses = expenses.filter(e => {
    if (effectiveBranchId && e.branchId !== effectiveBranchId) return false;
    if (!filterByDate(e.date)) return false;
    return true;
  });

  const displayEmployees = users.filter(u => {
    if (!['admin', 'teacher', 'instructor'].includes(u.role) || u.isDeleted) return false;
    if (effectiveBranchId && u.branchId !== effectiveBranchId) return false;
    return true;
  });
  const teachersCount = displayEmployees.length;
  
  const totalIncome = displayPayments.reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);
  const totalIncomeCash = displayPayments.filter(p => p.method === 'naqd').reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);
  const totalIncomeCard = displayPayments.filter(p => p.method === 'karta').reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);
  const totalIncomeBank = displayPayments.filter(p => p.method === 'hisob').reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);

  const totalExpenses = displayExpenses.reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);
  const netProfit = totalIncome - totalExpenses;
  
  const expectedIncome = displayStudents.reduce((acc, curr) => {
    const debt = Math.max(0, (Number(curr.coursePrice) || 0) - (Number(curr.paidAmount) || 0));
    return acc + debt;
  }, 0);

  const transactions = useMemo(() => {
    const p = displayPayments.map(payment => {
      const student = displayStudents.find(s => s.id === payment.studentId);
      return {
        id: payment.id,
        date: new Date(payment.date),
        type: 'income',
        amount: Number(payment.amount) || 0,
        title: student ? `${student.firstName} ${student.lastName}` : 'Noma\'lum o\'quvchi',
        note: payment.method === 'naqd' ? 'Naqd pul' : payment.method === 'karta' ? 'Plastik karta' : 'Hisob raqam',
        addedBy: users.find(u => u.id === payment.addedBy)?.name || payment.addedBy,
      };
    });

    const e = displayExpenses.map(expense => {
      let catLabel = expense.category;
      switch (expense.category) {
        case 'salary': catLabel = 'Oylik maosh'; break;
        case 'fuel': catLabel = 'Yoqilg\'i'; break;
        case 'rent': catLabel = 'Ijara'; break;
        case 'tax': catLabel = 'Soliq'; break;
      }
      return {
        id: expense.id,
        date: new Date(expense.date),
        type: 'expense',
        amount: Number(expense.amount) || 0,
        title: catLabel,
        note: expense.note,
        addedBy: users.find(u => u.id === expense.addedBy)?.name || expense.addedBy,
      };
    });

    let merged = [...p, ...e].sort((a, b) => b.date.getTime() - a.date.getTime());
    
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      merged = merged.filter(t => t.title.toLowerCase().includes(q) || t.note.toLowerCase().includes(q));
    }
    
    return merged;
  }, [displayPayments, displayExpenses, displayStudents, users, searchQuery]);

  const debtors = displayStudents.filter(s => (Number(s.coursePrice) || 0) > (Number(s.paidAmount) || 0));

  const groupedDebtors = useMemo(() => {
    const groupsMap = new Map<string, any>();
    
    debtors.forEach(student => {
      const gId = student.groupId || 'no-group';
      if (!groupsMap.has(gId)) {
        groupsMap.set(gId, {
          id: gId,
          name: displayGroups.find(g => g.id === gId)?.name || 'Guruhsiz',
          students: [],
          totalDebt: 0,
          totalPaid: 0,
          totalPrice: 0
        });
      }
      const groupData = groupsMap.get(gId);
      const debt = Math.max(0, (Number(student.coursePrice) || 0) - (Number(student.paidAmount) || 0));
      
      groupData.students.push({ ...student, debt });
      groupData.totalDebt += debt;
      groupData.totalPaid += Number(student.paidAmount) || 0;
      groupData.totalPrice += Number(student.coursePrice) || 0;
    });

    return Array.from(groupsMap.values()).sort((a, b) => b.totalDebt - a.totalDebt);
  }, [debtors, displayGroups]);

  const [expandedGroups, setExpandedGroups] = useState<string[]>([]);
  const toggleGroup = (id: string) => {
    setExpandedGroups(prev => prev.includes(id) ? prev.filter(gId => gId !== id) : [...prev, id]);
  };

  const monthlyData = useMemo(() => {
    const months: Record<string, { month: string; income: number; expense: number }> = {};
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setMonth(d.getMonth() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      months[key] = { month: key, income: 0, expense: 0 };
    }
    
    displayPayments.forEach(p => {
      const d = new Date(p.date);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (months[key]) months[key].income += (Number(p.amount) || 0);
    });
    displayExpenses.forEach(e => {
      const d = new Date(e.date);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (months[key]) months[key].expense += (Number(e.amount) || 0);
    });
    return Object.values(months).map(m => ({
      ...m,
      month: `${UZ_MONTHS[Number(m.month.slice(5, 7)) - 1].slice(0, 3)} ${m.month.slice(2, 4)}`
    }));
  }, [displayPayments, displayExpenses]);

  const expensesBreakdown = useMemo(() => {
    const categories: Record<string, number> = {};
    displayExpenses.forEach(e => {
      let catLabel = e.category;
      switch (e.category) {
        case 'salary': catLabel = 'Oylik maosh'; break;
        case 'fuel': catLabel = 'Yoqilg\'i'; break;
        case 'rent': catLabel = 'Ijara'; break;
        case 'tax': catLabel = 'Soliq'; break;
      }
      categories[catLabel] = (categories[catLabel] || 0) + (Number(e.amount) || 0);
    });
    return Object.entries(categories).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  }, [displayExpenses]);

  const handleExport = () => {
    let dataToExport: typeof transactions = [];
    
    if (activeTab === 'overview') {
      dataToExport = transactions;
    } else if (activeTab === 'income') {
      dataToExport = transactions.filter(t => t.type === 'income');
    } else if (activeTab === 'expense') {
      dataToExport = transactions.filter(t => t.type === 'expense');
    } else if (activeTab === 'debt') {
      exportToExcel({
        data: debtors.map(s => ({
          'O\'quvchi': `${s.firstName} ${s.lastName}`,
          'Telefon': s.phone,
          'Jami summa': s.coursePrice,
          'To\'langan': s.paidAmount,
          'Qarz': s.coursePrice - s.paidAmount
        })),
        columns: [
          { header: 'O\'quvchi', key: 'O\'quvchi' },
          { header: 'Telefon', key: 'Telefon' },
          { header: 'Jami summa', key: 'Jami summa' },
          { header: 'To\'langan', key: 'To\'langan' },
          { header: 'Qarz', key: 'Qarz' }
        ],
        fileName: 'Qarzdorlar'
      });
      return;
    }

    exportToExcel({
      data: dataToExport.map(t => ({
        'Sana': t.date.toLocaleDateString('uz-UZ'),
        'Turi': t.type === 'income' ? 'Kirim' : 'Chiqim',
        'Maqsad': t.title,
        'Izoh': t.note,
        'Summa': t.amount,
        'Kiritdi': t.addedBy
      })),
      columns: [
        { header: 'Sana', key: 'Sana' },
        { header: 'Turi', key: 'Turi' },
        { header: 'Maqsad', key: 'Maqsad' },
        { header: 'Izoh', key: 'Izoh' },
        { header: 'Summa', key: 'Summa' },
        { header: 'Kiritdi', key: 'Kiritdi' }
      ],
      fileName: 'Moliyaviy_Hisobot'
    });
  };

  const branchStudents = displayStudents;
  const branchGroups = displayGroups;
  const filteredStudentsForPayment = selectedGroupId ? branchStudents.filter(s => s.groupId === selectedGroupId && (s.coursePrice - s.paidAmount) > 0) : [];

  const renderTxList = (list: typeof transactions) => (
    <ul className="stagger divide-y divide-border">
      {list.length === 0 && <li className="py-10 text-center text-text-muted">Ma'lumot topilmadi</li>}
      {list.map((t) => (
        <li key={t.id} className="flex items-center gap-3 px-4 py-3">
          <span className={cn('w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0', t.type === 'income' ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger')}>
            {t.type === 'income' ? <IconTrendingUp size={20} /> : <IconTrendingDown size={20} />}
          </span>
          <span className="flex-1 min-w-0">
            <span className="block font-medium truncate">{t.title}</span>
            <span className="block text-xs text-text-muted truncate">
              {t.date.toLocaleString('uz-UZ', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
              {t.note ? ` · ${t.note}` : ''}
            </span>
          </span>
          <span className={cn('font-bold tabular whitespace-nowrap text-sm', t.type === 'income' ? 'text-success' : 'text-danger')}>
            {t.type === 'income' ? '+' : '−'}{t.amount.toLocaleString()}
          </span>
          <button
            type="button"
            onClick={() => handleDeleteTransaction(t.id, t.type as 'income' | 'expense')}
            className="w-9 h-9 -mr-1 rounded-lg flex items-center justify-center text-text-muted hover:text-danger hover:bg-danger/10"
            aria-label="O'chirish"
          >
            <IconTrash size={18} />
          </button>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="space-y-5 md:space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-[28px] font-extrabold text-text-primary tracking-tight">Umumiy hisobot</h1>
          <p className="text-sm text-text-secondary mt-1">Filialingizning umumiy va moliyaviy holati</p>
        </div>
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5">
          <div className="flex items-center gap-2 bg-bg-card border border-border px-3 rounded-[10px] h-11">
            <IconCalendar size={18} className="text-text-secondary" />
              <select
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value as any)}
                className="flex-1 bg-transparent text-sm font-semibold outline-none text-text-primary cursor-pointer pr-2"
              >
                <option value="all" className="bg-bg-card text-text-primary">Barcha vaqt</option>
                <option value="today" className="bg-bg-card text-text-primary">Bugun</option>
                <option value="week" className="bg-bg-card text-text-primary">Bu hafta</option>
                <option value="month" className="bg-bg-card text-text-primary">Bu oy</option>
                <option value="last_month" className="bg-bg-card text-text-primary">O'tgan oy</option>
                <option value="year" className="bg-bg-card text-text-primary">Bu yil</option>
                <option value="custom" className="bg-bg-card text-text-primary">Boshqa sana...</option>
              </select>
          </div>
          {dateFilter === 'custom' && (
            <div className="flex items-center gap-2 animate-fade-in bg-bg-card border border-border px-3 rounded-[10px] h-11">
              <input 
                type="date" 
                value={customStartDate} 
                onChange={e => setCustomStartDate(e.target.value)} 
                className="bg-transparent text-sm font-semibold outline-none text-text-primary cursor-pointer" 
              />
              <span className="text-text-muted text-sm font-medium">-</span>
              <input 
                type="date" 
                value={customEndDate} 
                onChange={e => setCustomEndDate(e.target.value)} 
                className="bg-transparent text-sm font-semibold outline-none text-text-primary cursor-pointer" 
              />
            </div>
          )}
          <div className="grid grid-cols-3 sm:flex gap-2">
            <Button onClick={() => setAddPaymentModalOpen(true)} className="gap-1.5 px-3 md:px-4 bg-success hover:bg-success/90 text-white">
              <IconPlus size={18} stroke={2.2} /> To'lov
            </Button>
            <Button variant="danger" onClick={() => setExpenseModalOpen(true)} className="gap-1.5 px-3 md:px-4">
              <IconPlus size={18} stroke={2.2} /> Xarajat
            </Button>
            <Button variant="outline" onClick={handleExport} className="gap-1.5 px-3 md:px-4">
              <IconDownload size={18} /> Eksport
            </Button>
          </div>
        </div>
      </div>

      <div className="stagger grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <Kpi label="Jami tushum" value={totalIncome} tone="success" icon={IconTrendingUp}>
          <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-2 text-xs text-text-secondary">
            <span>Naqd: <b className="tabular">{totalIncomeCash.toLocaleString()}</b></span>
            <span>Karta: <b className="tabular">{totalIncomeCard.toLocaleString()}</b></span>
            {totalIncomeBank > 0 && <span>Bank: <b className="tabular">{totalIncomeBank.toLocaleString()}</b></span>}
          </div>
        </Kpi>
        <Kpi label="Jami xarajat" value={totalExpenses} tone="danger" icon={IconTrendingDown} />
        <Kpi label="Sof foyda" value={netProfit} tone={netProfit >= 0 ? 'accent' : 'danger'} icon={IconWallet} />
        <Kpi label="Qarzdorlik" value={expectedIncome} tone="warning" icon={IconAlertCircle} onClick={() => { setActiveTab('debt'); setCurrentPage(1); }} />
      </div>

      <div className="stagger grid grid-cols-3 gap-2.5 md:gap-4">
        {[
          { key: 'students', label: "O'quvchilar", value: displayStudents.length, icon: IconUsers },
          { key: 'groups', label: 'Guruhlar', value: displayGroups.length, icon: IconBooks },
          { key: 'employees', label: 'Xodimlar', value: teachersCount, icon: IconShield },
        ].map(c => (
          <button
            key={c.key}
            type="button"
            onClick={() => setActiveListModal(c.key as any)}
            className="lift press flex flex-col md:flex-row md:items-center gap-2 md:gap-3 bg-bg-card border border-border rounded-2xl p-3 md:px-5 md:py-4 text-left hover:border-accent/40"
          >
            <span className="w-9 h-9 md:w-11 md:h-11 rounded-xl bg-accent-bg text-accent flex items-center justify-center flex-shrink-0">
              <c.icon size={20} />
            </span>
            <span className="min-w-0">
              <span className="block text-lg md:text-xl font-extrabold tabular leading-tight"><CountUp value={c.value} /></span>
              <span className="block text-xs md:text-sm text-text-secondary truncate">{c.label}</span>
            </span>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6">
        <Card className="lg:col-span-2 border-border bg-bg-card">
          <CardContent className="p-4 md:p-6">
            <h3 className="text-base md:text-lg font-bold text-text-primary mb-4 md:mb-6">Daromad va Xarajat Dinamikasi</h3>
            <div className="h-[240px] md:h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyData} margin={{ top: 10, right: 10, left: 0, bottom: 30 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" opacity={0.5} />
                  <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: 'var(--text-secondary)' }} dy={10} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: 'var(--text-secondary)' }} tickFormatter={(val) => val >= 1000000 ? `${(val / 1000000).toFixed(1).replace(/\.0$/, '')}M` : val >= 1000 ? `${(val / 1000).toFixed(0)}K` : val} width={55} />
                  <RechartsTooltip 
                    cursor={{ fill: 'var(--bg-hover)', opacity: 0.5 }}
                    contentStyle={{ borderRadius: '12px', border: '1px solid var(--border)', backgroundColor: 'var(--bg-card)', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                    formatter={(value: number) => [`${value.toLocaleString()} UZS`, '']}
                  />
                  <Legend wrapperStyle={{ paddingTop: '20px' }} verticalAlign="bottom" />
                  <Bar dataKey="income" name="Tushum" fill="#12B76A" radius={[4, 4, 0, 0]} maxBarSize={40} />
                  <Bar dataKey="expense" name="Xarajat" fill="#F04438" radius={[4, 4, 0, 0]} maxBarSize={40} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border bg-bg-card">
          <CardContent className="p-4 md:p-6">
            <h3 className="text-base md:text-lg font-bold text-text-primary mb-4 md:mb-6">Xarajatlar taqsimoti</h3>
            <div className="h-[240px] md:h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={expensesBreakdown}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {expensesBreakdown.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <RechartsTooltip 
                    contentStyle={{ borderRadius: '12px', border: '1px solid var(--border)', backgroundColor: 'var(--bg-card)' }}
                    formatter={(value: number) => [`${value.toLocaleString()} UZS`, 'Xarajat']}
                  />
                  <Legend layout="horizontal" verticalAlign="bottom" align="center" />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 md:mx-0 md:px-0">
        {([['overview', 'Umumiy'], ['income', 'Tushumlar'], ['expense', 'Xarajatlar'], ['debt', 'Qarzdorlik']] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => { setActiveTab(key); setCurrentPage(1); }}
            className={cn(
              'h-10 px-4 rounded-full text-sm font-semibold whitespace-nowrap border transition-colors',
              activeTab === key ? 'bg-accent text-white border-accent' : 'bg-bg-card text-text-secondary border-border hover:bg-bg-hover'
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {activeTab === 'overview' && (
        <div className="space-y-6">
          <Card className="shadow-sm border-border bg-bg-card overflow-hidden">
            <CardContent className="p-0">
              <div className="p-4 md:p-6 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-lg font-bold text-text-primary">Moliyaviy operatsiyalar</h3>
                  <p className="text-sm text-text-muted mt-1">So'nggi barcha tranzaksiyalar tarixi</p>
                </div>
              </div>
              <div className="md:hidden">{renderTxList(transactions.slice((currentPage - 1) * 10, currentPage * 10))}</div>
              <div className="hidden md:block overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Sana</TableHead>
                      <TableHead>Turi</TableHead>
                      <TableHead>Maqsad</TableHead>
                      <TableHead>To'lov usuli / Izoh</TableHead>
                      <TableHead>Xodim</TableHead>
                      <TableHead className="text-right">Summa</TableHead>
                      <TableHead className="text-center w-16">Amal</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {transactions.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center py-8 text-text-muted">Ma'lumot topilmadi</TableCell>
                      </TableRow>
                    ) : (
                      transactions.slice((currentPage - 1) * 10, currentPage * 10).map((t) => (
                        <TableRow key={t.id} className="hover:bg-bg-hover/50">
                          <TableCell className="text-sm whitespace-nowrap">
                            {t.date.toLocaleString('uz-UZ', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                          </TableCell>
                          <TableCell>
                            <span className={cn("px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap", t.type === 'income' ? "bg-emerald-500/10 text-emerald-600" : "bg-rose-500/10 text-rose-600")}>
                              {t.type === 'income' ? 'Tushum' : 'Xarajat'}
                            </span>
                          </TableCell>
                          <TableCell className="font-medium text-text-primary">{t.title}</TableCell>
                          <TableCell className="text-text-muted text-sm">{t.note || '-'}</TableCell>
                          <TableCell className="text-text-secondary text-sm">
                            <span className="opacity-90">{t.addedBy}</span>
                          </TableCell>
                          <TableCell className={cn("text-right font-bold whitespace-nowrap", t.type === 'income' ? "text-emerald-600" : "text-rose-600")}>
                            {t.type === 'income' ? '+' : '-'}{t.amount.toLocaleString()} UZS
                          </TableCell>
                          <TableCell className="text-center">
                            <Button 
                              variant="outline" 
                              size="sm" 
                              onClick={() => handleDeleteTransaction(t.id, t.type as 'income' | 'expense')} 
                              className="text-rose-600 hover:bg-rose-600 hover:text-white border-rose-500/20 px-2 h-8"
                            >
                              <IconTrash size={16} />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
              
              {transactions.length > 0 && (
                <div className="flex items-center justify-between p-4 border-t border-border">
                  <span className="text-sm text-text-muted">Jami: {transactions.length} ta operatsiya</span>
                  <div className="flex gap-2">
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={() => setCurrentPage(p => Math.max(1, p - 1))} 
                      disabled={currentPage === 1}
                    >
                      Oldingi
                    </Button>
                    <span className="text-sm font-medium py-1.5 px-3 bg-bg-hover rounded-lg">
                      {currentPage} / {Math.ceil(transactions.length / 10)}
                    </span>
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={() => setCurrentPage(p => Math.min(Math.ceil(transactions.length / 10), p + 1))} 
                      disabled={currentPage === Math.ceil(transactions.length / 10)}
                    >
                      Keyingi
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {(activeTab === 'income' || activeTab === 'expense') && (
        <Card className="shadow-sm border-border bg-bg-card overflow-hidden">
          <CardContent className="p-0">
            <div className="p-4 border-b border-border flex items-center gap-4 bg-bg-base/30">
              <div className="relative flex-1 md:max-w-sm">
                <IconSearch size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none" />
                <input 
                  type="text"
                  placeholder="Qidirish..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full h-11 bg-bg-card border border-border rounded-[10px] pl-10 pr-4 text-base md:text-sm focus:outline-none focus:border-accent transition-colors"
                />
              </div>
            </div>
            <div className="md:hidden">{renderTxList(transactions.filter(t => t.type === activeTab).slice((currentPage - 1) * 10, currentPage * 10))}</div>
            <div className="hidden md:block overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Sana</TableHead>
                    <TableHead>Maqsad</TableHead>
                    <TableHead>Izoh</TableHead>
                    <TableHead>Kiritdi</TableHead>
                    <TableHead className="text-right">Summa</TableHead>
                    <TableHead className="text-center w-16">Amal</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(() => {
                    const filtered = transactions.filter(t => t.type === activeTab);
                    const paginated = filtered.slice((currentPage - 1) * 10, currentPage * 10);
                    
                    if (filtered.length === 0) return (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-8 text-text-muted">Ma'lumot topilmadi</TableCell>
                      </TableRow>
                    );
                    
                    return paginated.map((t) => (
                      <TableRow key={t.id} className="hover:bg-bg-hover/50">
                        <TableCell className="text-sm whitespace-nowrap">
                          {t.date.toLocaleString('uz-UZ', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </TableCell>
                        <TableCell className="font-medium text-text-primary">{t.title}</TableCell>
                        <TableCell className="text-text-muted text-sm">{t.note || '-'}</TableCell>
                        <TableCell className="text-text-secondary text-sm">{t.addedBy}</TableCell>
                        <TableCell className={cn("text-right font-bold whitespace-nowrap", t.type === 'income' ? "text-emerald-600" : "text-rose-600")}>
                          {t.type === 'income' ? '+' : '-'}{t.amount.toLocaleString()} UZS
                        </TableCell>
                        <TableCell className="text-center">
                          <Button 
                            variant="outline" 
                            size="sm" 
                            onClick={() => handleDeleteTransaction(t.id, t.type as 'income' | 'expense')} 
                            className="text-rose-600 hover:bg-rose-600 hover:text-white border-rose-500/20 px-2 h-8"
                          >
                            <IconTrash size={16} />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ));
                  })()}
                </TableBody>
              </Table>
            </div>
            
            {/* Pagination for Income/Expense */}
            {(() => {
              const filtered = transactions.filter(t => t.type === activeTab);
              if (filtered.length === 0) return null;
              return (
                <div className="flex items-center justify-between p-4 border-t border-border">
                  <span className="text-sm text-text-muted">Jami: {filtered.length} ta operatsiya</span>
                  <div className="flex gap-2">
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={() => setCurrentPage(p => Math.max(1, p - 1))} 
                      disabled={currentPage === 1}
                    >
                      Oldingi
                    </Button>
                    <span className="text-sm font-medium py-1.5 px-3 bg-bg-hover rounded-lg">
                      {currentPage} / {Math.ceil(filtered.length / 10)}
                    </span>
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={() => setCurrentPage(p => Math.min(Math.ceil(filtered.length / 10), p + 1))} 
                      disabled={currentPage === Math.ceil(filtered.length / 10)}
                    >
                      Keyingi
                    </Button>
                  </div>
                </div>
              );
            })()}
          </CardContent>
        </Card>
      )}

      {activeTab === 'debt' && (
        <Card className="shadow-sm border-border bg-bg-card overflow-hidden">
          <CardContent className="p-0">
            <div className="stagger md:hidden divide-y divide-border">
              {groupedDebtors.length === 0 && <div className="py-10 text-center text-text-muted">Qarzdorlar yo'q</div>}
              {groupedDebtors.slice((currentPage - 1) * 10, currentPage * 10).map((group) => {
                const isExpanded = expandedGroups.includes(group.id);
                const progress = group.totalPrice > 0 ? Math.min(100, (group.totalPaid / group.totalPrice) * 100) : 0;
                return (
                  <div key={group.id}>
                    <button type="button" onClick={() => toggleGroup(group.id)} className="w-full p-4 text-left flex items-center gap-3">
                      <span className="flex-1 min-w-0">
                        <span className="flex items-center gap-2 font-semibold">
                          <span className="truncate">{group.name}</span>
                          <span className="text-xs font-medium text-text-muted bg-bg-hover px-2 py-0.5 rounded-full flex-shrink-0">{group.students.length} kishi</span>
                        </span>
                        <span className="block h-1.5 bg-bg-hover rounded-full overflow-hidden mt-2">
                          <span className="block h-full bg-success" style={{ width: `${progress}%` }} />
                        </span>
                      </span>
                      <span className="text-right flex-shrink-0">
                        <span className="block text-danger font-bold tabular">{group.totalDebt.toLocaleString()}</span>
                        <span className="block text-xs text-text-muted">UZS qarz</span>
                      </span>
                      {isExpanded ? <IconChevronDown size={18} className="text-text-muted" /> : <IconChevronRight size={18} className="text-text-muted" />}
                    </button>
                    {isExpanded && (
                      <div className="bg-bg-base px-4 py-2 space-y-2">
                        {group.students.map((st: any) => (
                          <div key={st.id} className="bg-bg-card border border-border rounded-xl p-3 flex items-center gap-3">
                            <span className="flex-1 min-w-0">
                              <span className="block font-medium truncate">{st.firstName} {st.lastName}</span>
                              <span className="block text-sm text-danger font-semibold tabular">{st.debt.toLocaleString()} UZS</span>
                            </span>
                            <a href={`tel:${st.phone}`} className="w-11 h-11 rounded-[10px] border border-border flex items-center justify-center text-text-secondary" aria-label="Qo'ng'iroq qilish"><IconPhone size={20} /></a>
                            <Button size="sm" className="min-h-[44px]" onClick={() => { setSelectedGroupId(st.groupId || ''); setSelectedStudentId(st.id); setAddPaymentModalOpen(true); }}>To'lov</Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="hidden md:block overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>O'quvchi / Guruh</TableHead>
                    <TableHead>Telefon</TableHead>
                    <TableHead>Umumiy summa</TableHead>
                    <TableHead>O'zlashtirish</TableHead>
                    <TableHead>Qarz</TableHead>
                    <TableHead className="text-right">Amal</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(() => {
                    const totalPages = Math.ceil(groupedDebtors.length / 10);
                    const paginated = groupedDebtors.slice((currentPage - 1) * 10, currentPage * 10);

                    if (groupedDebtors.length === 0) return (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-8 text-text-muted">Qarzdorlar yo'q</TableCell>
                      </TableRow>
                    );

                    return paginated.map((group) => {
                      const isExpanded = expandedGroups.includes(group.id);
                      const groupProgress = group.totalPrice > 0 ? (group.totalPaid / group.totalPrice) * 100 : 0;
                      return (
                        <React.Fragment key={group.id}>
                          <TableRow 
                            className="hover:bg-bg-hover/50 cursor-pointer bg-bg-base/30"
                            onClick={() => toggleGroup(group.id)}
                          >
                            <TableCell className="font-bold text-text-primary flex items-center gap-2">
                              {isExpanded ? <IconChevronDown size={18} /> : <IconChevronRight size={18} />}
                              {group.name} <span className="text-xs font-normal text-text-muted bg-bg-card px-2 py-0.5 rounded-full">{group.students.length} kishi</span>
                            </TableCell>
                            <TableCell></TableCell>
                            <TableCell className="font-semibold">{group.totalPrice.toLocaleString()} UZS</TableCell>
                            <TableCell>
                              <div className="w-32 h-2 bg-bg-card rounded-full overflow-hidden border border-border">
                                <div className="h-full bg-emerald-500" style={{ width: `${Math.min(100, groupProgress)}%` }}></div>
                              </div>
                            </TableCell>
                            <TableCell className="text-rose-600 font-bold">{group.totalDebt.toLocaleString()} UZS</TableCell>
                            <TableCell></TableCell>
                          </TableRow>
                          
                          {isExpanded && group.students.map((s: any) => {
                            const studentProgress = s.coursePrice > 0 ? (s.paidAmount / s.coursePrice) * 100 : 0;
                            return (
                              <TableRow key={s.id} className="hover:bg-bg-hover/50 bg-bg-card">
                                <TableCell className="font-medium text-text-primary pl-8">{s.firstName} {s.lastName}</TableCell>
                                <TableCell className="text-text-secondary">{s.phone}</TableCell>
                                <TableCell>{Number(s.coursePrice).toLocaleString()} UZS</TableCell>
                                <TableCell>
                                  <div className="flex items-center gap-2">
                                    <div className="w-24 h-1.5 bg-bg-base rounded-full overflow-hidden border border-border">
                                      <div className="h-full bg-emerald-400" style={{ width: `${Math.min(100, studentProgress)}%` }}></div>
                                    </div>
                                    <span className="text-xs text-text-muted">{Math.round(studentProgress)}%</span>
                                  </div>
                                </TableCell>
                                <TableCell className="text-rose-500 font-semibold">{s.debt.toLocaleString()} UZS</TableCell>
                                <TableCell className="text-right">
                                  <Button size="sm" variant="outline" onClick={() => {
                                    setSelectedGroupId(s.groupId || '');
                                    setSelectedStudentId(s.id);
                                    setAddPaymentModalOpen(true);
                                  }} className="border-accent text-accent hover:bg-accent hover:text-white h-8 text-xs">
                                    To'lov
                                  </Button>
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </React.Fragment>
                      );
                    });
                  })()}
                </TableBody>
              </Table>
            </div>
            
            {/* Pagination for Debt Tab */}
            {groupedDebtors.length > 0 && (
              <div className="flex items-center justify-between p-4 border-t border-border">
                <span className="text-sm text-text-muted">Jami: {groupedDebtors.length} ta guruh</span>
                <div className="flex gap-2">
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))} 
                    disabled={currentPage === 1}
                  >
                    Oldingi
                  </Button>
                  <span className="text-sm font-medium py-1.5 px-3 bg-bg-hover rounded-lg">
                    {currentPage} / {Math.ceil(groupedDebtors.length / 10) || 1}
                  </span>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={() => setCurrentPage(p => Math.min(Math.ceil(groupedDebtors.length / 10), p + 1))} 
                    disabled={currentPage >= Math.ceil(groupedDebtors.length / 10)}
                  >
                    Keyingi
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Admin specific modales */}
      <Modal isOpen={addPaymentModalOpen} onClose={() => setAddPaymentModalOpen(false)} title="To'lov kiritish">
        <form onSubmit={handleAddPaymentSubmit} className="space-y-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-text-primary">Guruhni tanlang</label>
            <select 
              className="w-full bg-bg-base border border-border rounded-lg px-4 py-2 text-text-primary focus:outline-none focus:border-accent transition-colors"
              value={selectedGroupId}
              onChange={(e) => {
                setSelectedGroupId(e.target.value);
                setSelectedStudentId(''); 
              }}
              required
            >
              <option value="" className="bg-bg-card text-text-primary">Guruhni tanlang</option>
              {branchGroups.map(g => (
                <option key={g.id} value={g.id} className="bg-bg-card text-text-primary">{g.name}</option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-text-primary">O'quvchini tanlang</label>
            <select 
              className="w-full bg-bg-base border border-border rounded-lg px-4 py-2 text-text-primary focus:outline-none focus:border-accent transition-colors"
              value={selectedStudentId}
              onChange={(e) => setSelectedStudentId(e.target.value)}
              required
              disabled={!selectedGroupId}
            >
              <option value="" className="bg-bg-card text-text-primary">O'quvchini tanlang</option>
              {filteredStudentsForPayment.map(s => {
                const debt = s.coursePrice - s.paidAmount;
                return (
                  <option key={s.id} value={s.id} disabled={debt <= 0} className="bg-bg-card text-text-primary">
                    {s.firstName} {s.lastName} {debt > 0 ? `(Qarzi: ${debt.toLocaleString()} so'm)` : `(Qarzi yo'q)`}
                  </option>
                );
              })}
            </select>
          </div>
          
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-text-primary">To'lov summasi (so'm)</label>
            <input 
              type="number" 
              placeholder="Masalan: 500000"
              className="w-full bg-bg-base border border-border rounded-lg px-4 py-2 text-text-primary focus:outline-none focus:border-accent transition-colors"
              value={paymentAmount}
              onChange={(e) => setPaymentAmount(e.target.value ? Number(e.target.value) : '')}
              required
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-border mt-4">
            <Button variant="outline" type="button" onClick={() => setAddPaymentModalOpen(false)}>Bekor qilish</Button>
            <Button type="submit" disabled={!selectedStudentId || !paymentAmount}>Saqlash</Button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        isOpen={deleteConfirm.isOpen}
        message="Haqiqatan ham bu tranzaksiyani o'chirmoqchimisiz? Ushbu amallni bekor qilib bo'lmaydi."
        onClose={() => setDeleteConfirm({ isOpen: false, id: '', type: 'income' })}
        onConfirm={confirmDelete}
      />

      {isExpenseModalOpen && <ExpenseForm onClose={() => setExpenseModalOpen(false)} />}
      <DataListModal 
        isOpen={!!activeListModal} 
        onClose={() => setActiveListModal(null)} 
        type={activeListModal}
        students={displayStudents}
        groups={displayGroups}
        employees={displayEmployees}
        branches={[]} // Branches not needed for Admin view
      />
    </div>
  );
};

export default AdminDashboard;
