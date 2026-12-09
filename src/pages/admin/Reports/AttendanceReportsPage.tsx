import { useEffect, useMemo, useState } from 'react';
import { IconCheck, IconX, IconDownload, IconCalendarEvent, IconUsers } from '@tabler/icons-react';
import { useGroupStore } from '../../../store/groupStore';
import { useStudentStore } from '../../../store/studentStore';
import { useAttendanceStore } from '../../../store/attendanceStore';
import { useAuthStore } from '../../../store/authStore';
import { useBranchStore } from '../../../store/branchStore';
import { cn } from '../../../components/ui/Button';
import { CountUp } from '../../../components/ui/CountUp';
import { exportToExcel } from '../../../utils/exportExcel';

const MOBILE_LESSONS = 10;
const LOW = 70;

const fmtDate = (d: string) => {
  const x = new Date(d);
  return `${String(x.getDate()).padStart(2, '0')}.${String(x.getMonth() + 1).padStart(2, '0')}`;
};

export const AttendanceReportsPage = () => {
  const { groups, fetchGroups } = useGroupStore();
  const { students, fetchStudents } = useStudentStore();
  const { attendances, fetchAttendances } = useAttendanceStore();
  const { activeBranchId } = useBranchStore();
  const user = useAuthStore(state => state.user);

  const [selectedGroup, setSelectedGroup] = useState<string>('');

  useEffect(() => {
    fetchGroups();
    fetchStudents();
    fetchAttendances();
  }, [fetchGroups, fetchStudents, fetchAttendances]);

  const displayBranchId = user?.role === 'superadmin' ? activeBranchId : user?.branchId;
  const activeGroups = useMemo(
    () => groups
      .filter(g => g.status === 'active' && (!displayBranchId || g.branchId === displayBranchId))
      .sort((a, b) => a.name.localeCompare(b.name)),
    [groups, displayBranchId]
  );

  // Birinchi guruhni avtomatik tanlash
  useEffect(() => {
    if (activeGroups.length && !activeGroups.some(g => g.id === selectedGroup)) {
      setSelectedGroup(activeGroups[0].id);
    }
  }, [activeGroups, selectedGroup]);

  const group = activeGroups.find(g => g.id === selectedGroup);

  const groupStudents = useMemo(
    () => students
      .filter(s => s.groupId === selectedGroup)
      .sort((a, b) => `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`)),
    [students, selectedGroup]
  );
  const lessons = useMemo(
    () => attendances
      .filter(a => a.groupId === selectedGroup)
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()),
    [attendances, selectedGroup]
  );

  const rows = useMemo(() => groupStudents.map(s => {
    const cells = lessons.map(att => {
      const rec = att.records.find(r => r.studentId === s.id);
      return rec ? rec.present : true;
    });
    const present = cells.filter(Boolean).length;
    const pct = cells.length ? Math.round((present / cells.length) * 100) : 0;
    return { student: s, cells, pct, absent: cells.length - present };
  }), [groupStudents, lessons]);

  const avg = rows.length && lessons.length
    ? Math.round(rows.reduce((sum, r) => sum + r.pct, 0) / rows.length)
    : 0;
  const lowCount = lessons.length ? rows.filter(r => r.pct < LOW).length : 0;
  const mobileStart = Math.max(0, lessons.length - MOBILE_LESSONS);

  const handleExport = () => {
    if (!group) return;
    const data = rows.map(r => {
      const row: Record<string, string | number> = { name: `${r.student.firstName} ${r.student.lastName}` };
      lessons.forEach((att, i) => { row[`d${i}`] = r.cells[i] ? '✓' : '✕'; });
      row.pct = `${r.pct}%`;
      return row;
    });
    exportToExcel({
      data,
      columns: [
        { header: "O'quvchi", key: 'name' },
        ...lessons.map((att, i) => ({ header: fmtDate(att.date), key: `d${i}` })),
        { header: 'Davomat', key: 'pct' },
      ],
      fileName: `Davomat_${group.name}`,
      sheetName: 'Davomat',
    });
  };

  const hasData = !!group && groupStudents.length > 0 && lessons.length > 0;

  return (
    <div className="space-y-4 md:space-y-5">
      {/* Sarlavha */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 md:gap-4 rise">
        <div>
          <h1 className="font-display text-[26px] md:text-[28px] font-extrabold text-text-primary tracking-tight leading-tight">
            <span className="md:hidden">Davomat</span>
            <span className="hidden md:inline">Davomat hisoboti</span>
          </h1>
          <p className="text-sm md:text-[15px] text-text-secondary mt-1">
            {group ? (
              <>
                <span className="md:hidden">{group.name}{lessons.length > 0 && ` · oxirgi ${Math.min(lessons.length, MOBILE_LESSONS)} dars`}</span>
                <span className="hidden md:inline">Nazariy darslar · {lessons.length} ta dars</span>
              </>
            ) : 'Guruhlar bo\'yicha davomat nazorati'}
          </p>
        </div>

        <div className="hidden md:flex items-end gap-2">
          <label className="flex flex-col gap-1 text-[13px] font-semibold text-text-secondary">
            Guruh
            <select
              value={selectedGroup}
              onChange={e => setSelectedGroup(e.target.value)}
              className="h-11 min-w-[240px] px-3 rounded-[10px] border border-border bg-bg-card text-sm font-medium text-text-primary focus:outline-none focus:border-accent cursor-pointer"
            >
              {activeGroups.length === 0 && <option value="">Faol guruh yo'q</option>}
              {activeGroups.map(g => (
                <option key={g.id} value={g.id}>
                  {g.name} ({students.filter(s => s.groupId === g.id).length} o'quvchi)
                </option>
              ))}
            </select>
          </label>
          <button
            onClick={handleExport}
            disabled={!hasData}
            className="press h-11 px-3.5 rounded-[10px] border border-border bg-bg-card text-sm font-semibold text-text-secondary hover:bg-bg-hover disabled:opacity-50 flex items-center gap-2"
          >
            <IconDownload size={18} /> Excel
          </button>
        </div>

        {/* Mobil: guruh chiplari */}
        {activeGroups.length > 0 && (
          <div role="tablist" className="md:hidden flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4">
            {activeGroups.map(g => {
              const on = g.id === selectedGroup;
              return (
                <button
                  key={g.id}
                  role="tab"
                  aria-selected={on}
                  onClick={() => setSelectedGroup(g.id)}
                  className={cn(
                    'press flex-none h-[38px] px-3.5 rounded-full text-sm font-semibold whitespace-nowrap border transition-colors',
                    on ? 'bg-text-primary text-bg-card border-text-primary' : 'bg-bg-card text-text-secondary border-border'
                  )}
                >
                  {g.name}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {!group ? (
        <EmptyState icon={<IconUsers size={40} stroke={1.5} />} title="Faol guruh yo'q" text="Davomat hisoboti faol guruhlar uchun ko'rsatiladi." />
      ) : groupStudents.length === 0 ? (
        <EmptyState icon={<IconUsers size={40} stroke={1.5} />} title="O'quvchilar yo'q" text="Bu guruhda hali o'quvchilar yo'q." />
      ) : lessons.length === 0 ? (
        <EmptyState icon={<IconCalendarEvent size={40} stroke={1.5} />} title="Davomat qilinmagan" text="Bu guruh uchun hali davomat olinmagan." />
      ) : (
        <div key={selectedGroup} className="space-y-4 md:space-y-5">
          {/* Mobil: umumiy ko'rsatkich */}
          <div className="md:hidden bg-brand text-white rounded-[18px] p-4 flex items-center gap-4 pop">
            <div
              className="w-[72px] h-[72px] rounded-full flex-none flex items-center justify-center transition-[background] duration-700"
              style={{ background: `conic-gradient(#FDB022 0 ${avg}%, rgba(255,255,255,.15) ${avg}% 100%)` }}
            >
              <div className="w-14 h-14 rounded-full bg-brand flex items-center justify-center font-display font-extrabold text-lg">
                <CountUp value={avg} format={v => `${Math.round(v)}%`} />
              </div>
            </div>
            <div>
              <div className="font-bold text-base">Guruh o'rtachasi</div>
              <div className="text-[13px] text-[#C7D2FE] mt-0.5">
                {lowCount > 0
                  ? `${lowCount} o'quvchi ${LOW}% dan past — ogohlantirish kerak`
                  : `Barcha o'quvchilar ${LOW}% dan yuqori`}
              </div>
            </div>
          </div>

          {/* Desktop: KPI */}
          <div className="hidden md:grid grid-cols-3 gap-3 stagger">
            <div className="lift bg-bg-card border border-border rounded-[14px] p-4">
              <div className="text-[13px] text-text-secondary">O'rtacha davomat</div>
              <div className="font-display text-2xl font-extrabold mt-1 text-text-primary">
                <CountUp value={avg} format={v => `${Math.round(v)}%`} />
              </div>
            </div>
            <div className="lift bg-bg-card border border-border rounded-[14px] p-4">
              <div className="text-[13px] text-text-secondary">O'tilgan darslar</div>
              <div className="font-display text-2xl font-extrabold mt-1 text-text-primary">
                <CountUp value={lessons.length} format={v => `${Math.round(v)} ta`} />
              </div>
            </div>
            <div className={cn(
              'lift rounded-[14px] p-4 border',
              lowCount > 0 ? 'bg-danger/10 border-danger/25' : 'bg-success/10 border-success/25'
            )}>
              <div className={cn('text-[13px]', lowCount > 0 ? 'text-danger' : 'text-success')}>{LOW}% dan past</div>
              <div className={cn('font-display text-2xl font-extrabold mt-1', lowCount > 0 ? 'text-danger' : 'text-success')}>
                <CountUp value={lowCount} format={v => `${Math.round(v)} o'quvchi`} />
              </div>
            </div>
          </div>

          {/* Mobil: o'quvchilar ro'yxati */}
          <div className="md:hidden bg-bg-card rounded-[18px] px-4 py-1">
            <ul className="stagger">
              {rows.map(r => {
                const cells = r.cells.slice(mobileStart);
                return (
                  <li key={r.student.id} className="py-3 border-b border-border/60 last:border-b-0 flex flex-col gap-2">
                    <div className="flex justify-between items-center gap-2">
                      <span className="font-semibold text-[15px] text-text-primary truncate">{r.student.firstName} {r.student.lastName}</span>
                      <strong className={cn('tabular-nums', r.pct < LOW ? 'text-danger' : 'text-text-primary')}>{r.pct}%</strong>
                    </div>
                    <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${MOBILE_LESSONS}, minmax(0, 1fr))` }}>
                      {cells.map((ok, i) => (
                        <span
                          key={i}
                          title={`${fmtDate(lessons[mobileStart + i].date)} · ${ok ? 'Keldi' : 'Kelmadi'}`}
                          className={cn('h-[22px] rounded-[5px] origin-bottom pop', ok ? 'bg-[#32D583]' : 'bg-[#F97066]')}
                          style={{ animationDelay: `${120 + i * 25}ms` }}
                        />
                      ))}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
          <div className="md:hidden flex gap-4 text-[13px] text-text-secondary px-1">
            <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-[3px] bg-[#32D583]" />Keldi</span>
            <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-[3px] bg-[#F97066]" />Kelmadi</span>
          </div>

          {/* Desktop: jadval */}
          <section className="hidden md:block bg-bg-card border border-border rounded-2xl overflow-hidden rise">
            <div className="px-5 py-3.5 flex gap-4 text-[13px] text-text-secondary border-b border-border/60">
              <span className="flex items-center gap-1.5">
                <span className="w-[22px] h-[22px] rounded-md bg-success/15 text-success flex items-center justify-center"><IconCheck size={14} stroke={3} /></span>Keldi
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-[22px] h-[22px] rounded-md bg-danger/15 text-danger flex items-center justify-center"><IconX size={14} stroke={3} /></span>Kelmadi
              </span>
            </div>
            <div className="overflow-x-auto overflow-y-hidden">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="bg-bg-hover text-text-secondary">
                    <th className="sticky left-0 z-10 bg-bg-hover px-5 py-3 text-left text-[13px] font-semibold min-w-[200px]">O'quvchi</th>
                    {lessons.map(att => (
                      <th key={att.id} className="px-1 py-3 text-center text-xs font-semibold w-11 whitespace-nowrap">{fmtDate(att.date)}</th>
                    ))}
                    <th className="px-5 py-3 text-right text-[13px] font-semibold">Davomat</th>
                  </tr>
                </thead>
                <tbody className="stagger">
                  {rows.map(r => (
                    <tr key={r.student.id} className="border-t border-border/60 hover:bg-bg-hover/60 transition-colors">
                      <td className="sticky left-0 z-10 bg-bg-card px-5 py-2.5 font-semibold text-text-primary whitespace-nowrap">
                        {r.student.firstName} {r.student.lastName}
                      </td>
                      {r.cells.map((ok, i) => (
                        <td key={lessons[i].id} className="px-1 py-1.5 text-center">
                          <span
                            aria-label={ok ? 'Keldi' : 'Kelmadi'}
                            className={cn(
                              'w-7 h-7 mx-auto rounded-[7px] flex items-center justify-center',
                              ok ? 'bg-success/15 text-success' : 'bg-danger/15 text-danger'
                            )}
                          >
                            {ok ? <IconCheck size={15} stroke={3} /> : <IconX size={15} stroke={3} />}
                          </span>
                        </td>
                      ))}
                      <td className={cn('px-5 py-2.5 text-right font-bold tabular-nums', r.pct < LOW ? 'text-danger' : 'text-text-primary')}>
                        {r.pct}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};

const EmptyState = ({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) => (
  <div className="bg-bg-card border border-border rounded-2xl p-10 md:p-16 flex flex-col items-center text-center pop">
    <div className="w-20 h-20 rounded-full bg-accent/10 text-accent flex items-center justify-center mb-5">{icon}</div>
    <h3 className="text-lg font-bold text-text-primary mb-1">{title}</h3>
    <p className="text-text-secondary max-w-sm">{text}</p>
  </div>
);

export default AttendanceReportsPage;
