import React, { useEffect, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { IconAlertTriangle, IconChevronRight } from '@tabler/icons-react';
import { useGroupStore } from '../../store/groupStore';
import { useAuthStore } from '../../store/authStore';
import { useStudentStore } from '../../store/studentStore';
import { useAttendanceStore } from '../../store/attendanceStore';
import { CountUp } from '../../components/ui/CountUp';
import { cn } from '../../components/ui/Button';
import {
  dayTitle, lessonsOn, nextLesson, groupAttendancePct, humanIn, timeRange, typeLabel, presentCount, shortCode, DAY_SHORT, DAY_KEYS, type Lesson,
} from './teacherUtils';

const ease = [0.16, 1, 0.3, 1] as const;

export const TeacherDashboard = () => {
  const user = useAuthStore(s => s.user);
  const { groups, fetchGroups } = useGroupStore();
  const { students, fetchStudents } = useStudentStore();
  const { attendances, fetchAttendances } = useAttendanceStore();
  const navigate = useNavigate();

  useEffect(() => { fetchGroups(); fetchStudents(); fetchAttendances(); }, [fetchGroups, fetchStudents, fetchAttendances]);

  const now = new Date();
  const myGroups = groups.filter(g => g.teacherId === user?.id);
  const activeGroups = myGroups.filter(g => g.status === 'active');
  const myIds = new Set(myGroups.map(g => g.id));
  const myStudents = students.filter(s => s.groupId && myIds.has(s.groupId) && s.status !== 'completed');
  const myAtt = attendances.filter(a => myIds.has(a.groupId));
  const today = lessonsOn(now, myGroups, students, myAtt, now);
  const doneToday = today.filter(l => l.state === 'done').length;
  const next = nextLesson(myGroups, students, myAtt, now);
  const totalRec = myAtt.reduce((s, a) => s + a.records.length, 0);
  const avg = totalRec ? Math.round((myAtt.reduce((s, a) => s + presentCount(a), 0) / totalRec) * 100) : null;
  const firstName = (user?.name || '').split(' ')[0] || "O'qituvchi";
  const hour = now.getHours();
  const greet = hour < 11 ? 'Xayrli tong' : hour < 18 ? 'Xayrli kun' : 'Xayrli kech';

  // Ketma-ket oxirgi 2 darsga kelmaganlar
  const alerts = useMemo(() => activeGroups.map(g => {
    const last = attendances.filter(a => a.groupId === g.id).sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 2);
    if (last.length < 2) return null;
    const absent = students.filter(s => s.groupId === g.id && s.status !== 'completed' &&
      last.every(a => a.records.some(r => r.studentId === s.id && !r.present)));
    return absent.length ? { group: g, absent } : null;
  }).filter(Boolean) as { group: typeof myGroups[number]; absent: typeof students }[], [activeGroups, attendances, students]);

  const goAttendance = (l: Lesson) => navigate(`/teacher/groups?group=${l.group.id}&date=${l.dateKey}`);
  const days = (g: typeof myGroups[number]) => {
    if (g.status !== 'active') return 'Tugagan';
    const slots = [...(g.schedule || [])].sort((a, b) => DAY_KEYS.indexOf(a.day) - DAY_KEYS.indexOf(b.day));
    if (!slots.length) return 'Jadval yo\'q';
    return `${slots.map(s => DAY_SHORT[DAY_KEYS.indexOf(s.day)]).join(', ')} ${slots[0].startTime}`;
  };

  const kpis = [
    { label: 'Mening guruhlarim', short: 'guruh', value: activeGroups.length },
    { label: "O'quvchilar", short: "o'quvchi", value: myStudents.length },
    { label: 'Bugungi darslar', short: 'bugun', value: today.length, sub: today.length ? `${doneToday} tasi o'tildi` : undefined, desktopOnly: true },
    { label: "O'rtacha davomat", short: 'davomat', value: avg ?? 0, pct: true, none: avg === null },
  ];

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      {/* salomlashish */}
      <div className="hidden md:block rise">
        <p className="text-sm font-medium text-text-secondary">{dayTitle(now)}</p>
        <h1 className="font-display text-[28px] font-extrabold text-text-primary tracking-tight mt-1">{greet}, {firstName}</h1>
      </div>

      {/* keyingi dars — hero */}
      <section className="rise bg-brand text-white rounded-[20px] md:rounded-2xl p-4 md:p-6 flex flex-col md:flex-row gap-3 md:gap-5 md:items-center relative overflow-hidden">
        <div aria-hidden className="absolute -right-16 -top-16 w-56 h-56 rounded-full bg-white/[0.05]" />
        <div className="md:hidden relative">
          <h1 className="font-display text-[24px] font-extrabold leading-tight">Salom, {firstName}</h1>
          <p className="text-sm text-[#C7D2FE] mt-0.5">{dayTitle(now)} · {today.length ? `${today.length} ta dars` : 'bugun dars yo\'q'}</p>
        </div>
        {next ? (
          <>
            <div className="flex-1 relative md:p-0 p-3.5 rounded-2xl md:rounded-none bg-white/[0.08] md:bg-transparent border border-white/[0.14] md:border-0">
              <div className="flex justify-between items-center">
                <span className="text-xs md:text-[13px] font-bold md:font-semibold text-gold tracking-wide">KEYINGI DARS · {humanIn(next.mins, next.inDays)}</span>
              </div>
              <div className="font-display text-xl md:text-2xl font-extrabold mt-1.5">{next.lesson.group.name} · {typeLabel(next.lesson.type)}</div>
              <div className="text-sm text-[#C7D2FE] mt-1">
                {next.inDays > 0 ? `${DAY_SHORT[next.lesson.date.getDay()]}, ` : ''}{timeRange(next.lesson.start)} · {next.lesson.count} o'quvchi
              </div>
              {next.inDays === 0 && (
                <button onClick={() => goAttendance(next.lesson)} className="md:hidden press w-full mt-3 h-12 rounded-xl bg-gold text-[#101828] text-[15px] font-bold">
                  Davomatni boshlash
                </button>
              )}
            </div>
            {next.inDays === 0 && (
              <button onClick={() => goAttendance(next.lesson)} className="hidden md:flex press relative h-12 px-5 rounded-[10px] bg-gold text-[#101828] text-[15px] font-bold items-center">
                Davomatni boshlash
              </button>
            )}
          </>
        ) : (
          <div className="relative text-sm text-[#C7D2FE]">Yaqin 7 kunda rejalashtirilgan dars yo'q.</div>
        )}
      </section>

      {/* KPI */}
      <div className="grid grid-cols-3 md:grid-cols-4 gap-2.5 md:gap-4 stagger">
        {kpis.map(k => (
          <div key={k.label} className={cn('lift bg-bg-card md:border md:border-border rounded-2xl p-3 md:p-5', k.desktopOnly && 'hidden md:block')}>
            <div className="hidden md:block text-sm text-text-secondary">{k.label}</div>
            <div className="font-display text-[22px] md:text-[26px] font-extrabold md:mt-1.5 tabular-nums text-text-primary">
              {k.none ? '—' : <><CountUp value={k.value} />{k.pct && '%'}</>}
            </div>
            <div className="md:hidden text-xs text-text-secondary">{k.short}</div>
            {k.sub && <div className="hidden md:block text-[13px] text-text-secondary">{k.sub}</div>}
          </div>
        ))}
      </div>

      {/* ogohlantirish (mobilda yuqorida) */}
      {alerts.length > 0 && <AlertBox alerts={alerts} className="md:hidden" />}

      <div className="flex gap-4 flex-wrap items-start">
        <section className="flex-[1_1_360px] min-w-0 bg-bg-card md:border md:border-border rounded-[18px] md:rounded-2xl p-4 md:px-6 md:py-5 flex flex-col gap-3 rise">
          <div className="flex justify-between items-center">
            <h2 className="font-display text-[17px] md:text-lg font-bold text-text-primary">Bugun</h2>
            <Link to="/teacher/schedule" className="text-sm font-semibold text-accent hover:underline">Jadval</Link>
          </div>
          <div className="flex flex-col gap-2 stagger">
            {today.map(l => {
              const done = l.state === 'done';
              const active = l.state === 'next' || l.state === 'now';
              return (
                <button key={l.key} onClick={() => goAttendance(l)}
                  className={cn('press flex gap-3 md:gap-3.5 items-center p-3 md:px-3.5 rounded-[14px] md:rounded-xl text-left transition-colors',
                    active ? 'bg-accent/10 hover:bg-accent/15' : 'bg-bg-hover/60 hover:bg-bg-hover')}>
                  <span className={cn('w-[46px] md:w-[52px] font-bold tabular-nums', done || l.state === 'missed' ? 'text-text-muted' : 'text-text-primary')}>{l.start}</span>
                  <div className="flex-1 min-w-0">
                    <div className={cn('font-semibold text-sm truncate', done ? 'text-text-secondary' : 'text-text-primary')}>{l.group.name} · {typeLabel(l.type)}</div>
                    <div className="text-[13px] text-text-secondary truncate">
                      {done ? `Davomat ${presentCount(l.attendance)}/${l.attendance!.records.length}` : `${l.count} o'quvchi`}
                    </div>
                  </div>
                  <span className={cn('text-xs md:text-[13px] font-bold md:font-semibold whitespace-nowrap',
                    done ? 'text-success' : active ? 'text-accent' : l.state === 'missed' ? 'text-[#B54708]' : 'text-text-muted')}>
                    {done ? "O'tildi" : l.state === 'now' ? 'Hozir' : l.state === 'next' ? 'Keyingi' : l.state === 'missed' ? 'Davomat yo\'q' : 'Rejada'}
                  </span>
                </button>
              );
            })}
            {today.length === 0 && <div className="py-8 text-center text-sm text-text-muted">Bugun dars yo'q</div>}
          </div>
        </section>

        <section className="flex-[1_1_360px] min-w-0 bg-bg-card md:border md:border-border rounded-[18px] md:rounded-2xl p-4 md:px-6 md:py-5 flex flex-col gap-1 rise" style={{ animationDelay: '80ms' }}>
          <h2 className="font-display text-[17px] md:text-lg font-bold text-text-primary mb-2">
            <span className="md:hidden">Guruhlarim</span><span className="hidden md:inline">Mening guruhlarim</span>
          </h2>
          {[...myGroups].sort((a, b) => (a.status === b.status ? a.name.localeCompare(b.name) : a.status === 'active' ? -1 : 1)).map((g, i) => {
            const pct = groupAttendancePct(attendances, g.id);
            const cnt = students.filter(s => s.groupId === g.id && s.status !== 'completed').length;
            return (
              <Link key={g.id} to={`/teacher/groups?group=${g.id}`} className="flex items-center gap-3 py-2.5 md:py-3 border-t border-border/60 group/row">
                <span className="md:hidden w-12 h-12 flex-none rounded-[14px] bg-accent/10 text-accent flex items-center justify-center font-display font-extrabold text-sm px-1 text-center leading-tight truncate">{shortCode(g.name)}</span>
                <span className="hidden md:block w-[180px] font-display font-bold text-text-primary truncate">{g.name}</span>
                <div className="flex-1 min-w-0">
                  <div className="h-1.5 rounded-full bg-bg-hover overflow-hidden">
                    <motion.div className={cn('h-full rounded-full', pct !== null && pct < 85 ? 'bg-[#F79009]' : 'bg-accent')}
                      initial={{ width: 0 }} animate={{ width: `${pct ?? 0}%` }} transition={{ duration: 0.8, ease, delay: 0.15 + i * 0.06 }} />
                  </div>
                  <div className="text-[13px] text-text-secondary mt-1.5 truncate"><span className="md:hidden">{g.name} · </span>{cnt} o'quvchi · {days(g)}</div>
                </div>
                <span className={cn('text-sm md:text-[13px] font-bold md:font-semibold tabular-nums', pct === null ? 'text-text-muted' : pct < 85 ? 'text-[#B54708]' : 'text-success')}>
                  {pct === null ? '—' : `${pct}%`}
                </span>
                <IconChevronRight size={16} className="hidden md:block text-text-muted group-hover/row:text-accent transition-colors" />
              </Link>
            );
          })}
          {myGroups.length === 0 && <div className="py-8 text-center text-sm text-text-muted">Sizga hali guruh biriktirilmagan</div>}
        </section>
      </div>

      {alerts.length > 0 && <AlertBox alerts={alerts} className="hidden md:flex" />}
    </div>
  );
};

const AlertBox = ({ alerts, className }: { alerts: { group: { id: string; name: string }; absent: { id: string; firstName: string; lastName: string }[] }[]; className?: string }) => (
  <div className={cn('flex-col gap-2 pop', className)}>
    {alerts.map(a => (
      <section key={a.group.id} className="bg-[#FFFAEB] border border-[#FEDF89] rounded-2xl p-3.5 md:px-5 md:py-4 flex gap-3 items-start md:items-center flex-wrap text-[#93370D]">
        <IconAlertTriangle size={20} className="flex-none mt-0.5 md:mt-0" />
        <div className="flex-1 min-w-0 text-sm">
          <strong>{a.group.name}:</strong> {a.absent.length} o'quvchi ketma-ket 2 darsga kelmadi —{' '}
          {a.absent.slice(0, 4).map(s => `${s.firstName} ${s.lastName.charAt(0)}.`).join(', ')}{a.absent.length > 4 ? ` va yana ${a.absent.length - 4}` : ''}
        </div>
        <Link to={`/teacher/groups?group=${a.group.id}`} className="text-sm font-semibold underline">Ko'rish</Link>
      </section>
    ))}
  </div>
);

export default TeacherDashboard;
