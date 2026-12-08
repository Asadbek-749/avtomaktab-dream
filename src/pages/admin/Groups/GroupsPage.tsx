import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { IconPlus, IconSearch, IconCheck, IconDownload, IconArrowBackUp, IconEdit, IconUsers, IconCar, IconClock, IconCalendarEvent, IconChevronRight, IconUser, IconBooks, IconUsersGroup } from '@tabler/icons-react';
import { motion } from 'framer-motion';
import { useGroupStore } from '../../../store/groupStore';
import { useStudentStore } from '../../../store/studentStore';
import { useBranchStore } from '../../../store/branchStore';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Card, CardContent } from '../../../components/ui/Card';
import { Modal } from '../../../components/ui/Modal';
import { useForm as useRHForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useAuthStore } from '../../../store/authStore';
import { useUserStore } from '../../../store/userStore';
import { exportToExcel } from '../../../utils/exportExcel';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../../components/ui/Table';
import { useConfirm } from '../../../hooks/useConfirm';

const groupSchema = z.object({
  name: z.string().min(2, "Guruh nomi kiritilishi shart"),
  teacherId: z.string().min(1, "O'qituvchini tanlang"),
  branchId: z.string().optional(),
  days: z.array(z.string()).min(1, "Kamida bitta kun tanlanishi kerak"),
  startTime: z.string().min(4, "Boshlanish vaqtini kiriting"),
  type: z.enum(['theory', 'practice'])
});

const IconUsersGroupIcon = () => <IconUsersGroup size={22} />;

const WEEK_DAYS = [
  { id: 'mon', label: 'Dushanba' },
  { id: 'tue', label: 'Seshanba' },
  { id: 'wed', label: 'Chorshanba' },
  { id: 'thu', label: 'Payshanba' },
  { id: 'fri', label: 'Juma' },
  { id: 'sat', label: 'Shanba' },
];

type GroupForm = z.infer<typeof groupSchema>;

export const GroupsPage = () => {
  const { groups, fetchGroups, addGroup, updateGroup } = useGroupStore();
  const { students, fetchStudents } = useStudentStore();
  const { users, fetchUsers } = useUserStore();
  const { branches, fetchBranches, activeBranchId } = useBranchStore();
  const user = useAuthStore(state => state.user);
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedGroup, setSelectedGroup] = useState<any>(null);
  const [editingGroup, setEditingGroup] = useState<any>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 12;
  const [ConfirmDialog, confirm] = useConfirm();

  const { register, handleSubmit, reset, formState: { errors } } = useRHForm<GroupForm>({
    resolver: zodResolver(groupSchema),
    defaultValues: {
      days: [],
      startTime: '09:00',
      type: 'theory',
      branchId: user?.role === 'superadmin' ? '' : user?.branchId
    }
  });

  const teachers = users.filter(u => u.role === 'teacher');

  const navigate = useNavigate();

  useEffect(() => {
    fetchGroups();
    fetchStudents();
    fetchBranches();
    fetchUsers();
  }, [fetchGroups, fetchStudents, fetchBranches, fetchUsers]);

  // If admin/teacher, they only see their branch. If superadmin, filter by activeBranchId
  const displayBranchId = user?.role === 'superadmin' ? activeBranchId : user?.branchId;
  
  const filteredGroups = groups.filter(g => {
    const matchSearch = g.name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchBranch = displayBranchId ? g.branchId === displayBranchId : true;
    const matchTab = g.status === 'active';
    return matchSearch && matchBranch && matchTab;
  });

  const totalPages = Math.ceil(filteredGroups.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedGroups = filteredGroups.slice(startIndex, startIndex + itemsPerPage);

  const onSubmit = (data: GroupForm) => {
    if (user) {
      if (editingGroup) {
        updateGroup(editingGroup.id, {
          name: data.name,
          teacherId: data.teacherId,
          branchId: data.branchId || user.branchId || '',
          schedule: data.days.map(day => ({
            day: day as any,
            startTime: data.startTime,
            type: data.type
          }))
        });
      } else {
        addGroup({
          name: data.name,
          teacherId: data.teacherId,
          branchId: data.branchId || user.branchId || '',
          status: 'active',
          schedule: data.days.map(day => ({
            day: day as any,
            startTime: data.startTime,
            type: data.type
          }))
        }, user.id);
      }
      setIsModalOpen(false);
      setEditingGroup(null);
      reset();
    }
  };

  const handleOpenAddModal = () => {
    setEditingGroup(null);
    reset({
      name: '',
      teacherId: '',
      days: [],
      startTime: '09:00',
      type: 'theory',
      branchId: user?.role === 'superadmin' ? '' : user?.branchId
    });
    setIsModalOpen(true);
  };

  const handleEditGroup = (group: any, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingGroup(group);
    reset({
      name: group.name,
      teacherId: group.teacherId,
      branchId: group.branchId,
      days: group.schedule.map((s: any) => s.day),
      startTime: group.schedule.length > 0 ? group.schedule[0].startTime : '09:00',
      type: group.schedule.length > 0 ? group.schedule[0].type : 'theory'
    });
    setIsModalOpen(true);
  };

  const handleCompleteGroup = async (groupId: string) => {
    if (await confirm("Haqiqatdan ham bu guruhni tugatmoqchimisiz?")) {
      updateGroup(groupId, { status: 'completed', completedAt: new Date().toISOString() });
    }
  };

  const handleReactivateGroup = async (groupId: string) => {
    if (await confirm("Haqiqatdan ham bu guruhni qayta faollashtirmoqchimisiz?")) {
      updateGroup(groupId, { status: 'active', completedAt: undefined });
    }
  };

  const handleExportGroup = (group: any) => {
    const groupStudents = students.filter(s => s.groupId === group.id);
    exportToExcel({
      data: groupStudents.map(s => ({
        ...s,
        fullName: `${s.firstName} ${s.lastName}`,
        debt: s.coursePrice - s.paidAmount,
        statusFormatted: s.status === 'active' ? 'O\'qimoqda' : 'Tugatgan'
      })),
      columns: [
        { header: 'Ism Familiya', key: 'fullName' },
        { header: 'Telefon', key: 'phone' },
        { header: 'Kurs Narxi', key: 'coursePrice' },
        { header: 'To\'langan', key: 'paidAmount' },
        { header: 'Qarzdorlik', key: 'debt' },
        { header: 'Holati', key: 'statusFormatted' }
      ],
      fileName: `Guruh_${group.name}_Hisobot`,
      sheetName: 'Oquvchilar'
    });
  };

  const handleViewGroupStudents = (group: any) => {
    navigate(`/admin/groups/${group.id}`);
  };

  const DAY_SHORT: Record<string, string> = { mon: 'Du', tue: 'Se', wed: 'Cho', thu: 'Pa', fri: 'Ju', sat: 'Sha', sun: 'Ya' };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5 md:space-y-6">
      <div className="flex justify-between items-center gap-4">
        <div className="min-w-0">
          <h2 className="text-xl md:text-2xl font-bold text-text-primary">Guruhlar</h2>
          <p className="text-sm text-text-secondary">{filteredGroups.length} ta faol guruh</p>
        </div>
        <Button className="gap-2 hidden md:inline-flex" onClick={handleOpenAddModal}>
          <IconPlus size={18} />
          Guruh yaratish
        </Button>
      </div>

      <div className="relative w-full md:w-80">
        <IconSearch size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none z-10" />
        <Input
          placeholder="Guruh nomi bo'yicha qidirish"
          className="pl-10 h-11"
          value={searchTerm}
          onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
        />
      </div>

      <div className="stagger grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 md:gap-5">
        {paginatedGroups.length === 0 ? (
          <div className="col-span-full py-12 text-center text-text-muted bg-bg-card border border-border rounded-2xl">
            Guruhlar topilmadi
          </div>
        ) : (
          paginatedGroups.map((group) => {
            const groupStudents = students.filter(s => s.groupId === group.id && s.status !== 'completed');
            const debt = groupStudents.reduce((sum, s) => sum + Math.max(0, s.coursePrice - s.paidAmount), 0);
            const teacherName = users.find(u => u.id === group.teacherId)?.name;
            return (
              <div key={group.id} className="lift bg-bg-card border border-border rounded-2xl flex flex-col hover:border-accent/40">
                <button type="button" onClick={() => handleViewGroupStudents(group)} className="p-4 md:p-5 text-left flex-1">
                  <div className="flex items-start gap-3">
                    <span className="w-11 h-11 rounded-xl bg-accent-bg text-accent flex items-center justify-center flex-shrink-0">
                      <IconUsersGroupIcon />
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block font-display text-[17px] font-extrabold truncate">{group.name}</span>
                      <span className="flex items-center gap-1.5 text-sm text-text-secondary truncate">
                        <IconUser size={14} className="flex-shrink-0" /> {teacherName || "O'qituvchi biriktirilmagan"}
                      </span>
                    </span>
                    <IconChevronRight size={20} className="text-text-muted mt-1 flex-shrink-0" />
                  </div>

                  <div className="grid grid-cols-2 gap-2 mt-4">
                    <div className="bg-bg-base rounded-xl px-3 py-2">
                      <div className="text-xs text-text-muted">O'quvchilar</div>
                      <div className="font-bold tabular">{groupStudents.length} ta</div>
                    </div>
                    <div className="bg-bg-base rounded-xl px-3 py-2">
                      <div className="text-xs text-text-muted">Qarz</div>
                      <div className={debt > 0 ? 'font-bold tabular text-danger' : 'font-bold text-success'}>
                        {debt > 0 ? debt.toLocaleString() : "Yo'q"}
                      </div>
                    </div>
                  </div>

                  {group.schedule.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-3">
                      {group.schedule.map((slot: any, idx: number) => (
                        <span
                          key={idx}
                          className={slot.type === 'practice'
                            ? 'inline-flex items-center gap-1 h-7 px-2.5 rounded-full text-xs font-semibold bg-[#F4F3FF] text-[#5925DC] dark:bg-[#5925DC]/20 dark:text-[#BDB4FE]'
                            : 'inline-flex items-center gap-1 h-7 px-2.5 rounded-full text-xs font-semibold bg-accent-bg text-accent'}
                          title={slot.type === 'practice' ? 'Amaliyot' : 'Nazariya'}
                        >
                          {slot.type === 'practice' ? <IconCar size={13} /> : <IconBooks size={13} />}
                          {DAY_SHORT[slot.day] || slot.day} {slot.startTime}
                        </span>
                      ))}
                    </div>
                  )}
                </button>

                <div className="flex items-center gap-2 px-4 md:px-5 py-3 border-t border-border">
                  <Button variant="outline" size="sm" className="flex-1 gap-1.5 min-h-[40px]" onClick={(e) => handleEditGroup(group, e)}>
                    <IconEdit size={16} /> Tahrirlash
                  </Button>
                  {group.status === 'active' ? (
                    <Button variant="outline" size="sm" className="flex-1 gap-1.5 min-h-[40px] text-success" onClick={() => handleCompleteGroup(group.id)}>
                      <IconCheck size={16} /> Tugatish
                    </Button>
                  ) : (
                    <Button variant="outline" size="sm" className="flex-1 gap-1.5 min-h-[40px] text-warning" onClick={() => handleReactivateGroup(group.id)}>
                      <IconArrowBackUp size={16} /> Tiklash
                    </Button>
                  )}
                  <Button variant="outline" size="sm" className="w-10 min-h-[40px] p-0" title="Excelga yuklash" aria-label="Excelga yuklash" onClick={() => handleExportGroup(group)}>
                    <IconDownload size={16} />
                  </Button>
                </div>
              </div>
            );
          })
        )}
      </div>

      <button
        type="button"
        onClick={handleOpenAddModal}
        className="md:hidden fixed right-4 bottom-[88px] z-30 w-14 h-14 rounded-2xl bg-accent text-white shadow-lg shadow-accent/30 flex items-center justify-center"
        aria-label="Guruh yaratish"
      >
        <IconPlus size={26} />
      </button>

      {totalPages > 1 && (
        <div className="flex justify-between items-center px-4 py-4 bg-bg-card border border-border rounded-xl mt-4">
          <p className="text-sm text-text-muted">
            Jami {filteredGroups.length} ta guruhdan {startIndex + 1}-{Math.min(startIndex + itemsPerPage, filteredGroups.length)}
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
            >
              Oldingi
            </Button>
            <div className="flex items-center gap-1">
              {Array.from({ length: totalPages }).map((_, i) => (
                <button
                  key={i}
                  onClick={() => setCurrentPage(i + 1)}
                  className={`w-8 h-8 rounded-md text-sm font-medium transition-colors ${
                    currentPage === i + 1 
                      ? 'bg-accent text-white' 
                      : 'text-text-secondary hover:bg-bg-hover'
                  }`}
                >
                  {i + 1}
                </button>
              ))}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
            >
              Keyingi
            </Button>
          </div>
        </div>
      )}

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={editingGroup ? "Guruhni tahrirlash" : "Yangi guruh yaratish"}>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input 
            label="Guruh nomi" 
            placeholder="Masalan: B-Toifa 12-guruh" 
            error={errors.name?.message} 
            {...register('name')} 
          />
          
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium text-text-primary">Filial</label>
              <select 
                className={`w-full bg-bg-base border ${errors.branchId ? 'border-danger' : 'border-border'} rounded-lg px-4 py-2 text-text-primary focus:outline-none focus:border-accent transition-colors`}
                {...register('branchId')}
                disabled={user?.role !== 'superadmin'}
              >
                <option value="">Filialni tanlang</option>
                {branches.map(b => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
              {errors.branchId && <span className="text-xs text-danger mt-1">{errors.branchId.message}</span>}
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium text-text-primary">Biriktirilgan o'qituvchi</label>
              <select 
                className={`w-full bg-bg-base border ${errors.teacherId ? 'border-danger' : 'border-border'} rounded-lg px-4 py-2 text-text-primary focus:outline-none focus:border-accent transition-colors`}
                {...register('teacherId')}
              >
                <option value="">O'qituvchini tanlang</option>
                {teachers.map(t => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
              {errors.teacherId && <span className="text-xs text-danger mt-1">{errors.teacherId.message}</span>}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-text-primary">Dars kunlari</label>
            <div className="flex flex-wrap gap-3">
              {WEEK_DAYS.map(day => (
                <label key={day.id} className="flex items-center gap-2 text-sm text-text-secondary cursor-pointer">
                  <input 
                    type="checkbox" 
                    value={day.id} 
                    {...register('days')}
                    className="rounded border-border text-accent focus:ring-accent"
                  />
                  {day.label}
                </label>
              ))}
            </div>
            {errors.days && <span className="text-xs text-danger mt-1">{errors.days.message}</span>}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Input 
              label="Boshlanish vaqti" 
              type="time" 
              error={errors.startTime?.message} 
              {...register('startTime')} 
            />
            
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium text-text-primary">Dars turi</label>
              <select 
                className={`w-full bg-bg-base border border-border rounded-lg px-4 py-2 text-text-primary focus:outline-none focus:border-accent transition-colors`}
                {...register('type')}
              >
                <option value="theory">Nazariya</option>
                <option value="practice">Amaliyot</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-3 mt-6">
            <Button variant="outline" type="button" onClick={() => setIsModalOpen(false)}>Bekor qilish</Button>
            <Button type="submit">{editingGroup ? "Saqlash" : "Qo'shish"}</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog />
    </motion.div>
  );
};

export default GroupsPage;
