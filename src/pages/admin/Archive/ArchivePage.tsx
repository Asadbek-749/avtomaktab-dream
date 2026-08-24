import React, { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useStudentStore } from '../../../store/studentStore';
import { useGroupStore } from '../../../store/groupStore';
import { usePaymentStore } from '../../../store/paymentStore';
import { useExpenseStore } from '../../../store/expenseStore';
import { useUserStore } from '../../../store/userStore';
import { useBranchStore } from '../../../store/branchStore';
import { useAuthStore } from '../../../store/authStore';
import { Card, CardContent } from '../../../components/ui/Card';
import { IconArchive, IconChevronRight } from '@tabler/icons-react';

export const ArchivePage = () => {
  const navigate = useNavigate();
  const { students, fetchStudents } = useStudentStore();
  const { groups, fetchGroups } = useGroupStore();
  const { payments, fetchPayments } = usePaymentStore();
  const { expenses, fetchExpenses } = useExpenseStore();
  const { users, fetchUsers } = useUserStore();
  const { activeBranchId, branches, fetchBranches } = useBranchStore();
  const user = useAuthStore(state => state.user);

  useEffect(() => {
    fetchStudents();
    fetchGroups();
    fetchPayments();
    fetchExpenses();
    fetchUsers();
    if (user?.role === 'superadmin') {
      fetchBranches();
    }
  }, [fetchStudents, fetchGroups, fetchPayments, fetchExpenses, fetchUsers, fetchBranches, user]);

  const displayBranchId = user?.role === 'superadmin' ? activeBranchId : user?.branchId;

  // Guruhlash mantiqi: Yil-Oy bo'yicha
  const monthlyData = useMemo(() => {
    const dataMap = new Map<string, {
      id: string,
      title: string,
      totalIncome: number,
      totalExpense: number
    }>();

    const isBranchActive = (branchId: string) => {
      const branch = branches.find(b => b.id === branchId);
      return branch ? !branch.isDeleted : false;
    };

    // Generate months from COMPLETED groups, payments, expenses
    const dates = [
      ...groups.filter(g => g.status === 'completed' && g.completedAt && isBranchActive(g.branchId)).map(g => g.completedAt),
      ...payments.filter(p => isBranchActive(p.branchId)).map(p => p.date),
      ...expenses.filter(e => isBranchActive(e.branchId)).map(e => e.date)
    ];

    dates.forEach(d => {
      if (!d) return;
      const dt = new Date(d);
      if (isNaN(dt.getTime())) return;
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      
      const uzbekMonths = ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr'];
      const title = `${uzbekMonths[dt.getMonth()]} ${dt.getFullYear()}`;
      
      if (!dataMap.has(key)) {
        dataMap.set(key, { id: key, title, totalIncome: 0, totalExpense: 0 });
      }
    });

    const months = Array.from(dataMap.values()).sort((a, b) => b.id.localeCompare(a.id));

    months.forEach(month => {
      const [yearStr, monthStr] = month.id.split('-');
      const y = parseInt(yearStr);
      const m = parseInt(monthStr) - 1;

      month.totalIncome = payments.filter(p => {
        if (!isBranchActive(p.branchId)) return false;
        if (displayBranchId && p.branchId !== displayBranchId) return false;
        const d = new Date(p.date);
        return d.getFullYear() === y && d.getMonth() === m;
      }).reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);

      month.totalExpense = expenses.filter(e => {
        if (!isBranchActive(e.branchId)) return false;
        if (displayBranchId && e.branchId !== displayBranchId) return false;
        const d = new Date(e.date);
        return d.getFullYear() === y && d.getMonth() === m;
      }).reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);
    });

    return months;
  }, [groups, payments, expenses, users, students, displayBranchId, branches]);

  const [activeTab, setActiveTab] = useState<'oylik' | 'ochirilgan'>('oylik');

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-text-primary">Arxiv</h2>
          <p className="text-text-muted">Oyma-oy arxiv tarixi va o'chirilgan ma'lumotlar</p>
        </div>
      </div>

      <div className="bg-bg-card p-4 rounded-xl border border-border">
        <div className="flex flex-wrap gap-2 bg-bg-base p-1 rounded-lg w-full sm:w-max">
          <button 
            onClick={() => setActiveTab('oylik')}
            className={`flex-1 sm:flex-none px-4 py-2 rounded-md text-sm font-medium transition-colors ${activeTab === 'oylik' ? 'bg-accent text-white shadow-sm' : 'text-text-secondary hover:text-text-primary'}`}
          >
            Oylik Arxiv
          </button>
          <button 
            onClick={() => setActiveTab('ochirilgan')}
            className={`flex-1 sm:flex-none px-4 py-2 rounded-md text-sm font-medium transition-colors ${activeTab === 'ochirilgan' ? 'bg-accent text-white shadow-sm' : 'text-text-secondary hover:text-text-primary'}`}
          >
            O'chirilganlar
          </button>
        </div>
      </div>

      {activeTab === 'oylik' && (
        <div className="space-y-4">
          {monthlyData.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12 text-text-muted">
                <IconArchive size={48} className="opacity-20 mb-2" />
                <p>Arxiv ma'lumotlari topilmadi</p>
              </CardContent>
            </Card>
          ) : (
            monthlyData.map(month => (
              <Card key={month.id} className="overflow-hidden border-border bg-bg-card hover:border-accent/50 transition-colors">
                <div 
                  className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-4 cursor-pointer hover:bg-bg-hover/50 transition-colors group gap-4 sm:gap-0"
                  onClick={() => navigate(`/${user?.role}/archive/${month.id}`)}
                >
                  <div className="flex items-center gap-3">
                    <IconChevronRight size={20} className="text-text-muted group-hover:text-accent transition-colors" />
                    <h3 className="text-lg font-semibold text-text-primary capitalize">{month.title}</h3>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2 sm:gap-6 text-sm font-medium pl-8 sm:pl-0">
                    <span className="text-emerald-600">Tushum: {month.totalIncome.toLocaleString()} UZS</span>
                    <span className="text-rose-600">Xarajat: {month.totalExpense.toLocaleString()} UZS</span>
                  </div>
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {activeTab === 'ochirilgan' && (
        <DeletedItemsSection />
      )}
    </motion.div>
  );
};

const DeletedItemsSection = () => {
  const { branches, updateBranch, hardDeleteBranch } = useBranchStore();
  const { users, updateUser, hardDeleteUser } = useUserStore();
  const deletedBranches = branches.filter(b => b.isDeleted);
  const deletedUsers = users.filter(u => u.isDeleted);

  const handleRestoreBranch = async (id: string) => {
    if (confirm("Ushbu filialni qayta tiklamoqchimisiz?")) {
      await updateBranch(id, { isDeleted: false });
    }
  };

  const handleRestoreUser = async (id: string) => {
    if (confirm("Ushbu xodimni qayta tiklamoqchimisiz?")) {
      await updateUser(id, { isDeleted: false, isActive: true });
    }
  };

  const handleHardDeleteBranch = async (id: string) => {
    if (confirm("DIQQAT! Ushbu filialni butunlay o'chirmoqchimisiz? Barcha arxivdagi guruhlar, to'lovlar, xarajatlar va o'quvchilar qo'shilib yo'q qilinadi! Bu amalni qaytarib bo'lmaydi!")) {
      await hardDeleteBranch(id);
    }
  };

  const handleHardDeleteUser = async (id: string) => {
    if (confirm("DIQQAT! Ushbu xodimni butunlay o'chirmoqchimisiz? Bu amalni qaytarib bo'lmaydi!")) {
      await hardDeleteUser(id);
    }
  };

  if (deletedBranches.length === 0 && deletedUsers.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12 text-text-muted">
          <p>O'chirilgan ma'lumotlar yo'q</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      {deletedBranches.length > 0 && (
          <Card className="border-border">
            <CardContent className="p-4">
              <h4 className="font-semibold text-text-primary mb-3">Filiallar</h4>
              <div className="space-y-2">
                {deletedBranches.map(b => (
                  <div key={b.id} className="flex justify-between items-center bg-bg-base p-2 rounded">
                    <span className="text-sm font-medium">{b.name}</span>
                    <div className="flex gap-2">
                      <button onClick={() => handleRestoreBranch(b.id)} className="text-xs text-blue-500 hover:underline">Tiklash</button>
                      <button onClick={() => handleHardDeleteBranch(b.id)} className="text-xs text-rose-500 hover:underline font-bold">🗑 Butunlay o'chirish</button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
        
        {deletedUsers.length > 0 && (
          <Card className="border-border">
            <CardContent className="p-4">
              <h4 className="font-semibold text-text-primary mb-3">Xodimlar</h4>
              <div className="space-y-2">
                {deletedUsers.map(u => (
                  <div key={u.id} className="flex justify-between items-center bg-bg-base p-2 rounded">
                    <div className="flex flex-col">
                      <span className="text-sm font-medium">{u.name}</span>
                      <span className="text-xs text-text-muted">{u.role} - {u.phone}</span>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => handleRestoreUser(u.id)} className="text-xs text-blue-500 hover:underline">Tiklash</button>
                      <button onClick={() => handleHardDeleteUser(u.id)} className="text-xs text-rose-500 hover:underline font-bold">🗑 Butunlay o'chirish</button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
  );
};

export default ArchivePage;
