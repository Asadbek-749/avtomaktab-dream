import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import { User, Branch } from '../../types';
import { useAuthStore } from '../../store/authStore';
import { IconPlus, IconEdit, IconTrash, IconCar, IconChevronDown, IconChevronRight, IconPhone } from '@tabler/icons-react';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { Input } from '../../components/ui/Input';
import { exportToExcel } from '../../utils/exportExcel';
import { IconDownload } from '@tabler/icons-react';
import { useConfirm } from '../../hooks/useConfirm';
import { useInstructorPaymentStore } from '../../store/instructorPaymentStore';
import { formatCurrency } from '../../utils/formatCurrency';

export const InstructorsPage = () => {
  const navigate = useNavigate();
  const { user: currentUser } = useAuthStore();
  const [instructors, setInstructors] = useState<User[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingInstructor, setEditingInstructor] = useState<User | null>(null);
  const [ConfirmDialog, confirm] = useConfirm();
  const [selectedBranchId, setSelectedBranchId] = useState<string>('all');
  
  const { summary, fetchSummary } = useInstructorPaymentStore();
  
  // Form state
  const [formData, setFormData] = useState({
    name: '',
    login: '',
    password: '',
    phone: '',
    branchId: currentUser?.role === 'admin' ? currentUser.branchId || '' : '',
    carModel: '',
    carNumber: '',
    transmission: 'manual',
    studentPrice: 200000
  });

  useEffect(() => {
    fetchData();
    fetchSummary();
  }, []);

  const fetchData = async () => {
    try {
      const users = await api.getUsers();
      let instructorList = users.filter((u: any) => u.role === 'instructor' && !u.isDeleted);
      if (currentUser?.role === 'admin') {
        instructorList = instructorList.filter((u: any) => u.branchId === currentUser.branchId);
      }
      setInstructors(instructorList);

      if (currentUser?.role === 'superadmin') {
        const branchList = await api.getBranches();
        setBranches(branchList);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleOpenModal = (instructor?: User) => {
    if (instructor) {
      setEditingInstructor(instructor);
      setFormData({
        name: instructor.name,
        login: instructor.login,
        password: '',
        phone: instructor.phone,
        branchId: instructor.branchId || '',
        carModel: instructor.carModel || '',
        carNumber: instructor.carNumber || '',
        transmission: instructor.transmission || 'manual',
        studentPrice: instructor.studentPrice || 200000
      });
    } else {
      setEditingInstructor(null);
      setFormData({
        name: '',
        login: '',
        password: '',
        phone: '',
        branchId: currentUser?.role === 'admin' ? currentUser.branchId || '' : '',
        carModel: '',
        carNumber: '',
        transmission: 'manual',
        studentPrice: 200000
      });
    }
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload: any = {
        name: formData.name,
        login: formData.login,
        phone: formData.phone,
        role: 'instructor',
        branchId: formData.branchId,
        carModel: formData.carModel,
        carNumber: formData.carNumber,
        transmission: formData.transmission,
        studentPrice: formData.studentPrice
      };
      if (formData.password) payload.password = formData.password;

      if (editingInstructor) {
        await api.updateUser(editingInstructor.id, payload);
      } else {
        await api.addUser(payload);
      }
      setIsModalOpen(false);
      fetchData();
    } catch (error: any) {
      const msg = error?.response?.data?.message || error?.message || "Xatolik yuz berdi. Login band bo'lishi mumkin.";
      alert(msg);
    }
  };

  const handleDelete = async (id: string) => {
    if (await confirm("Rostdan ham arxivga o'tkazmoqchimisiz?")) {
      await api.deleteUser(id);
      fetchData();
    }
  };

  const getBranchName = (id: string) => branches.find(b => b.id === id)?.name || '-';

  const handleExport = () => {
    exportToExcel({
      data: instructors.map(instructor => ({
        ...instructor,
        branchName: getBranchName(instructor.branchId || ''),
        transmissionFormatted: instructor.transmission === 'auto' ? 'Avtomat' : 'Mexanika'
      })),
      columns: [
        { header: 'Ism F.O', key: 'name' },
        { header: 'Telefon', key: 'phone' },
        { header: 'Login', key: 'login' },
        { header: 'Mashina Modeli', key: 'carModel' },
        { header: 'Mashina Raqami', key: 'carNumber' },
        { header: 'Uzatmalar qutisi', key: 'transmissionFormatted' },
        { header: 'Filial', key: 'branchName' }
      ],
      fileName: 'instruktorlar_royxati',
      sheetName: 'Instruktorlar'
    });
  };

  const handleExportFinance = () => {
    exportToExcel({
      data: summary.map(s => ({
        ...s,
        branchName: getBranchName(s.branchId || ''),
        priceFormatted: formatCurrency(s.pricePerStudent),
        earnedFormatted: formatCurrency(s.totalEarned),
        advancesFormatted: formatCurrency(s.totalAdvances),
        balanceFormatted: formatCurrency(s.balance)
      })),
      columns: [
        { header: 'Ism F.O', key: 'name' },
        { header: 'O\'quvchilar', key: 'studentCount' },
        { header: 'Narx (har biri)', key: 'priceFormatted' },
        { header: 'Jami ishlagan', key: 'earnedFormatted' },
        { header: 'Olingan avanslar', key: 'advancesFormatted' },
        { header: 'Qoldiq (Balans)', key: 'balanceFormatted' },
        { header: 'Filial', key: 'branchName' }
      ],
      fileName: 'instruktorlar_moliyasi',
      sheetName: 'Moliya'
    });
  };

  const filteredInstructors = instructors.filter(i => {
    if (currentUser?.role === 'superadmin' && selectedBranchId !== 'all') {
      return i.branchId === selectedBranchId;
    }
    return true;
  });

  const initialsOf = (name: string) => name.split(' ').filter(Boolean).slice(0, 2).map(p => p[0]).join('').toUpperCase();

  return (
    <div className="space-y-4 md:space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-text-primary">Amaliyot instruktorlari</h1>
          <p className="text-sm text-text-secondary">{filteredInstructors.length} ta instruktor</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          {currentUser?.role === 'superadmin' && (
            <div className="relative">
              <select
                className="appearance-none w-full bg-bg-card border border-border rounded-[10px] pl-4 pr-10 h-11 text-base md:text-sm font-medium text-text-primary focus:outline-none focus:border-accent cursor-pointer sm:min-w-[200px]"
                value={selectedBranchId}
                onChange={(e) => setSelectedBranchId(e.target.value)}
              >
                <option value="all">Barcha filiallar</option>
                {branches.map(b => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
              <IconChevronDown size={16} className="absolute right-4 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none" />
            </div>
          )}
          <div className="grid grid-cols-2 sm:flex gap-2">
            <Button variant="outline" className="gap-2" onClick={handleExportFinance}>
              <IconDownload size={18} /> Moliya
            </Button>
            <Button variant="outline" className="gap-2" onClick={handleExport}>
              <IconDownload size={18} /> Ro'yxat
            </Button>
            <Button onClick={() => handleOpenModal()} className="gap-2 hidden md:inline-flex">
              <IconPlus size={18} /> Instruktor qo'shish
            </Button>
          </div>
        </div>
      </div>

      {filteredInstructors.length === 0 && (
        <div className="bg-bg-card border border-border rounded-2xl py-12 text-center text-text-muted">Instruktorlar yo'q</div>
      )}

      <div className="stagger grid gap-3 md:gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filteredInstructors.map(instructor => {
          const fin = summary.find(s => s.instructorId === instructor.id);
          return (
            <div key={instructor.id} className="lift bg-bg-card border border-border rounded-2xl flex flex-col hover:border-accent/40">
              <button
                type="button"
                onClick={() => navigate(`/${currentUser?.role}/instructors/${instructor.id}`)}
                className="p-4 text-left flex-1"
              >
                <div className="flex items-center gap-3">
                  <span className="w-12 h-12 rounded-full bg-[#F4F3FF] text-[#5925DC] dark:bg-[#5925DC]/20 dark:text-[#BDB4FE] font-bold flex items-center justify-center flex-shrink-0">
                    {initialsOf(instructor.name)}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block font-semibold truncate">{instructor.name}</span>
                    <span className="block text-sm text-text-secondary truncate">{instructor.phone}</span>
                  </span>
                  <IconChevronRight size={20} className="text-text-muted flex-shrink-0" />
                </div>

                <div className="flex items-center gap-2 mt-3 text-sm text-text-secondary">
                  <IconCar size={16} className="flex-shrink-0" />
                  <span className="truncate">{instructor.carModel || 'Mashina yo\'q'}</span>
                  {instructor.carNumber && <span className="px-2 h-6 inline-flex items-center rounded-md border border-border text-xs font-semibold text-text-primary tabular flex-shrink-0">{instructor.carNumber}</span>}
                  <span className="ml-auto text-xs font-semibold flex-shrink-0">{instructor.transmission === 'auto' ? 'Avtomat' : 'Mexanika'}</span>
                </div>
                {currentUser?.role === 'superadmin' && (
                  <div className="text-xs text-text-muted mt-1">Filial: {getBranchName(instructor.branchId || '')}</div>
                )}

                {fin && (
                  <div className="grid grid-cols-3 gap-2 mt-3">
                    <div className="bg-bg-base rounded-xl px-2.5 py-2 min-w-0">
                      <div className="text-[11px] text-text-muted">O'quvchi</div>
                      <div className="text-sm font-bold tabular">{fin.studentCount}</div>
                    </div>
                    <div className="bg-bg-base rounded-xl px-2.5 py-2 min-w-0">
                      <div className="text-[11px] text-text-muted">Ishlagan</div>
                      <div className="text-sm font-bold tabular text-success truncate">{formatCurrency(fin.totalEarned)}</div>
                    </div>
                    <div className="bg-bg-base rounded-xl px-2.5 py-2 min-w-0">
                      <div className="text-[11px] text-text-muted">Qoldiq</div>
                      <div className="text-sm font-bold tabular text-accent truncate">{formatCurrency(fin.balance)}</div>
                    </div>
                  </div>
                )}
              </button>

              <div className="flex items-center gap-2 px-4 py-3 border-t border-border">
                <a href={`tel:${instructor.phone}`} className="w-10 h-10 rounded-[10px] border border-border flex items-center justify-center text-text-secondary hover:bg-bg-hover" aria-label="Qo'ng'iroq qilish">
                  <IconPhone size={18} />
                </a>
                <Button variant="outline" size="sm" className="flex-1 gap-1.5 min-h-[40px]" onClick={() => handleOpenModal(instructor)}>
                  <IconEdit size={16} /> Tahrirlash
                </Button>
                <Button variant="outline" size="sm" className="w-10 min-h-[40px] p-0 text-danger" title="Arxivga o'tkazish" aria-label="Arxivga o'tkazish" onClick={() => handleDelete(instructor.id)}>
                  <IconTrash size={16} />
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => handleOpenModal()}
        className="md:hidden fixed right-4 bottom-[88px] z-30 w-14 h-14 rounded-2xl bg-accent text-white shadow-lg shadow-accent/30 flex items-center justify-center"
        aria-label="Instruktor qo'shish"
      >
        <IconPlus size={26} />
      </button>

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={editingInstructor ? 'Tahrirlash' : 'Yangi Instruktor'}>
        <form onSubmit={handleSubmit} className="space-y-5 py-2">
          <Input 
            label="Ism Familiya" 
            required 
            type="text" 
            placeholder="Asadbek Shodiyev"
            value={formData.name} 
            onChange={e => setFormData({...formData, name: e.target.value})} 
          />
          
          <div className="grid grid-cols-2 gap-4">
            <Input 
              label="Login" 
              required 
              type="text" 
              placeholder="asadbek001"
              value={formData.login} 
              onChange={e => setFormData({...formData, login: e.target.value})} 
            />
            <Input 
              label={`Parol ${editingInstructor ? '(ixtiyoriy)' : ''}`}
              required={!editingInstructor} 
              type="text" 
              placeholder={editingInstructor ? 'O\'zgartirish uchun yozing' : '********'}
              value={formData.password} 
              onChange={e => setFormData({...formData, password: e.target.value})} 
            />
          </div>
          
          <Input 
            label="Telefon raqam" 
            required 
            type="text" 
            placeholder="+998901234567"
            value={formData.phone} 
            onChange={e => setFormData({...formData, phone: e.target.value})} 
          />
          
          <div className="grid grid-cols-2 gap-4">
            <Input 
              label="Mashina rusumi" 
              required 
              type="text" 
              placeholder="Cobalt"
              value={formData.carModel} 
              onChange={e => setFormData({...formData, carModel: e.target.value})} 
            />
            <Input 
              label="Davlat raqami" 
              required 
              type="text" 
              placeholder="01 A 777 AA"
              value={formData.carNumber} 
              onChange={e => setFormData({...formData, carNumber: e.target.value})} 
            />
          </div>

          <div className="flex flex-col gap-1.5 w-full">
            <label className="text-sm font-medium text-text-primary ml-1">Korobka turi</label>
            <select 
              className="w-full bg-white dark:bg-gray-900 border border-border rounded-xl px-4 py-3 text-sm text-text-primary focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/50 transition-all shadow-sm"
              value={formData.transmission} 
              onChange={e => setFormData({...formData, transmission: e.target.value})}
            >
              <option value="manual">Mexanika</option>
              <option value="auto">Avtomat</option>
            </select>
          </div>

          {currentUser?.role === 'superadmin' && (
            <div className="flex flex-col gap-1.5 w-full">
              <label className="text-sm font-medium text-text-primary ml-1">Filial</label>
              <select 
                required 
                className="w-full bg-white dark:bg-gray-900 border border-border rounded-xl px-4 py-3 text-sm text-text-primary focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/50 transition-all shadow-sm"
                value={formData.branchId} 
                onChange={e => setFormData({...formData, branchId: e.target.value})}
              >
                <option value="">Filialni tanlang</option>
                {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
          )}

          <div className="flex flex-col gap-1.5 w-full mt-4">
            <label className="text-sm font-medium text-text-primary ml-1">O'quvchi uchun to'lov summasi (UZS)</label>
            <input 
              type="number"
              required 
              className="w-full bg-white dark:bg-gray-900 border border-border rounded-xl px-4 py-3 text-sm text-text-primary focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/50 transition-all shadow-sm"
              placeholder="Masalan: 200000"
              value={formData.studentPrice} 
              onChange={e => setFormData({...formData, studentPrice: Number(e.target.value)})}
            />
          </div>

          <div className="flex justify-end gap-3 mt-8">
            <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>Bekor qilish</Button>
            <Button type="submit">Saqlash</Button>
          </div>
        </form>
      </Modal>
      <ConfirmDialog />
    </div>
  );
};
