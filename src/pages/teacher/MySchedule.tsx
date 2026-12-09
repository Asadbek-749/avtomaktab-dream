import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react';
import { useAuthStore } from '../../store/authStore';
import { useGroupStore } from '../../store/groupStore';
import { useStudentStore } from '../../store/studentStore';
import { useAttendanceStore } from '../../store/attendanceStore';
import { cn } from '../../components/ui/Button';
import { UZ_MONTHS } from '../../utils/format';
import { DAY_SHORT, dayTitle, lessonsOn, presentCount, timeRange, typeLabel, ymd, type Lesson } from './teacherUtils';

const mondayOf = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };

export const MySchedule = () => {
  const user = useAuthStore(s => s.user);
  const { groups, fetchGroups } = useGroupStore();
  const { students, fetchStudents } = useStudentStore();
  const { attendances, fetchAttendances } = useAttendanceStore();
  const navigate = useNavigate();
  const [offset, setOffset] = useState(0);
  const [dir, setDir] = useState(0);

  useEffect(() => { fetchGroups(); fetchStudents(); fetchAttendances(); }, [fetchGroups, fetchStudents, fetchAttendances]);

  const now = new Date();
  const todayKey = ymd(now);
  const myGroups = groups.filter(g => g.teacherId === user?.id);
  const start = mondayOf(now); start.setDate(start.getDate() + offset * 7);
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d; });
  const week = days.map(d => ({ d, lessons: lessonsOn(d, myGroups, students, attendances, now) }));
  const total = week.reduce((s, w) => s + w.lessons.length, 0);
  const end = days[6];
  const range = start.getMonth() === end.getMonth()
    ? `${start.getDate()} — ${end.getDate()} ${UZ_MONTHS[end.getMonth()].toLowerCase()}`
    : `${start.getDate()} ${UZ_MONTHS[start.getMonth()].slice(0, 3).toLowerCase()} — ${end.getDate()} ${UZ_MONTHS[end.getMonth()].slice(0, 3).toLowerCase()}`;

  const go = (n: number) => { setDir(n === 0 ? -Math.sign(offset) : n - offset); setOffset(n); };
  const open = (l: Lesson) => navigate(`/teacher/groups?group=${l.group.id}&date=${l.dateKey}`);
  // mobilda o'tgan bo'sh kunlarni yashiramiz (joriy hafta)
  const mobileWeek = week.filter(w => w.lessons.length || ymd(w.d) >= todayKey || offset !== 0);

  return (
    <div className="flex flex-col gap-4 md:gap-5 md:max-w-[960px]">
      <div className="flex justify-between items-start md:items-center gap-3 flex-wrap rise">
        <div className="min-w-0">
          <h1 className="font-display text-[26px] md:text-[28px] font-extrabold text-text-primary tracking-tight leading-tight">Mening jadvalim</h1>
          <p className="text-sm text-text-secondary mt-0.5 md:mt-1">{range} · {total ? `haftada ${total} dars` : 'dars yo\'q'}</p>
        </div>
        <div className="flex gap-2">
          <button aria-label="Oldingi hafta" onClick={() => go(offset - 1)} className="press w-11 h-11 rounded-xl md:rounded-[10px] border border-border bg-bg-card flex items-center justify-center text-text-primary hover:bg-bg-hover">
            <IconChevronLeft size={18} />
          </button>
          <button onClick={() => go(0)} disabled={offset === 0} className="press h-11 px-3.5 rounded-xl md:rounded-[10px] border border-border bg-bg-card text-sm font-semibold text-text-primary hover:bg-bg-hover disabled:opacity-50">
            Bu hafta
          </button>
          <button aria-label="Keyingi hafta" onClick={() => go(offset + 1)} className="press w-11 h-11 rounded-xl md:rounded-[10px] border border-border bg-bg-card flex items-center justify-center text-text-primary hover:bg-bg-hover">
            <IconChevronRight size={18} />
          </button>
        </div>
      </div>

      <AnimatePresence mode="wait" initial={false} custom={dir}>
        <motion.div key={offset} custom={dir}
          initial={{ opacity: 0, x: dir * 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: dir * -24 }} transition={{ duration: 0.22 }}
          className="flex flex-col gap-[18px] md:gap-4">
          {/* desktop */}
          <div className="hidden md:flex flex-col gap-4 stagger">
            {week.map(({ d, lessons }) => {
              const isToday = ymd(d) === todayKey;
              return (
                <section key={ymd(d)} className="flex gap-4 items-start">
                  <div className="w-[72px] flex-none text-center pt-2.5">
                    <div className={cn('text-[13px] font-semibold', isToday ? 'text-accent' : 'text-text-secondary')}>{DAY_SHORT[d.getDay()]}</div>
                    <div className={cn('w-11 h-11 mx-auto mt-0.5 rounded-full flex items-center justify-center font-display text-xl font-extrabold',
                      isToday ? 'bg-accent text-white' : 'text-text-primary')}>{d.getDate()}</div>
                  </div>
                  <div className="flex-1 flex flex-col gap-2 min-w-0">
                    {lessons.length === 0 && <div className="p-4 border border-dashed border-border rounded-xl text-sm text-text-muted">Dars yo'q</div>}
                    {lessons.map(l => {
                      const done = l.state === 'done';
                      const active = l.state === 'next' || l.state === 'now';
                      return (
                        <div key={l.key} className={cn('lift bg-bg-card border border-border rounded-xl px-4 py-3.5 flex items-center gap-4 flex-wrap border-l-4',
                          done ? 'border-l-text-muted' : l.state === 'missed' ? 'border-l-[#F79009]' : 'border-l-accent', active && 'ring-1 ring-accent/30')}>
                          <div className={cn('w-[104px] font-bold tabular-nums', done ? 'text-text-secondary' : 'text-text-primary')}>{timeRange(l.start)}</div>
                          <div className="flex-1 min-w-[180px]">
                            <div className="font-semibold text-text-primary">{l.group.name} · {typeLabel(l.type)}</div>
                            <div className="text-[13px] text-text-secondary">{l.count} o'quvchi{l.state === 'now' ? ' · hozir davom etmoqda' : ''}</div>
                          </div>
                          {done ? (
                            <button onClick={() => open(l)} className="text-[13px] font-semibold text-success hover:underline">
                              Davomat {presentCount(l.attendance)}/{l.attendance!.records.length}
                            </button>
                          ) : l.state === 'plan' ? (
                            <span className="text-[13px] font-semibold text-text-muted">Rejada</span>
                          ) : (
                            <button onClick={() => open(l)}
                              className={cn('press h-10 px-3.5 rounded-[10px] text-sm font-semibold',
                                active ? 'bg-accent text-white hover:bg-accent/90' : 'border border-border text-text-primary hover:bg-bg-hover')}>
                              {l.state === 'missed' ? 'Davomat olinmagan' : 'Davomat'}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>

          {/* mobil */}
          <div className="md:hidden flex flex-col gap-[18px] stagger">
            {mobileWeek.map(({ d, lessons }) => {
              const isToday = ymd(d) === todayKey;
              return (
                <div key={ymd(d)} className="flex flex-col gap-2">
                  <div className={cn('text-sm font-bold px-1', isToday ? 'text-accent' : 'text-text-secondary')}>
                    {isToday ? 'Bugun · ' : ''}{dayTitle(d).replace(/-(\S+)$/, (_, m) => `-${m.slice(0, 3)}`)}
                  </div>
                  {lessons.length === 0 && <div className="text-sm text-text-muted px-1 pb-1">Dars yo'q</div>}
                  {lessons.map(l => {
                    const done = l.state === 'done';
                    const active = l.state === 'next' || l.state === 'now';
                    const tag = done ? `Davomat ${presentCount(l.attendance)}/${l.attendance!.records.length}`
                      : l.state === 'now' ? 'Hozir' : l.state === 'next' ? 'Keyingi' : l.state === 'missed' ? 'Davomat yo\'q' : 'Rejada';
                    return (
                      <div key={l.key} onClick={() => (done || l.state === 'missed') && open(l)}
                        className={cn('bg-bg-card rounded-2xl p-3.5 flex flex-col gap-1 border-2 transition-opacity',
                          active ? 'border-accent' : 'border-transparent', done && 'opacity-75', (done || l.state === 'missed') && 'cursor-pointer press')}>
                        <div className="flex justify-between items-center">
                          <strong className="tabular-nums text-text-primary">{timeRange(l.start)}</strong>
                          <span className={cn('px-2.5 py-[3px] rounded-full text-xs font-semibold',
                            done ? 'bg-success/10 text-success' : active ? 'bg-accent text-white' : l.state === 'missed' ? 'bg-[#FFFAEB] text-[#B54708]' : 'bg-bg-hover text-text-secondary')}>{tag}</span>
                        </div>
                        <div className="font-semibold text-[15px] text-text-primary">{l.group.name} · {typeLabel(l.type)}</div>
                        <div className="text-[13px] text-text-secondary">{l.count} o'quvchi</div>
                        {active && (
                          <button onClick={() => open(l)} className="press h-11 mt-1 rounded-xl bg-accent text-white text-[15px] font-semibold">Davomat olish</button>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })}
            {mobileWeek.length === 0 && <div className="bg-bg-card rounded-2xl py-12 text-center text-text-muted">Bu haftada dars qolmadi</div>}
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
};

export default MySchedule;
