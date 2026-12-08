import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { IconBooks, IconCar, IconChevronRight, IconUser } from '@tabler/icons-react';
import { useGroupStore } from '../../../store/groupStore';
import { useAuthStore } from '../../../store/authStore';
import { useUserStore } from '../../../store/userStore';
import { cn } from '../../../components/ui/Button';

const ALL_DAYS = [
  { id: 'mon', label: 'Dushanba', short: 'Du' },
  { id: 'tue', label: 'Seshanba', short: 'Se' },
  { id: 'wed', label: 'Chorshanba', short: 'Cho' },
  { id: 'thu', label: 'Payshanba', short: 'Pa' },
  { id: 'fri', label: 'Juma', short: 'Ju' },
  { id: 'sat', label: 'Shanba', short: 'Sha' },
  { id: 'sun', label: 'Yakshanba', short: 'Ya' },
];

const MONTHS = ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avg', 'sen', 'okt', 'noy', 'dek'];

type Lesson = { groupId: string; groupName: string; teacherName: string; startTime: string; type: string };

/** Joriy haftaning dushanbadan boshlangan sanalari */
const weekDates = () => {
  const now = new Date();
  const monday = new Date(now);
  monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  return ALL_DAYS.map((_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d;
  });
};

const LessonCard = ({ lesson, onOpen }: { lesson: Lesson; onOpen: () => void }) => {
  const practice = lesson.type === 'practice';
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        'w-full text-left bg-bg-card border border-border rounded-xl p-3 flex items-center gap-3 hover:border-accent/40 transition-colors border-l-[3px]',
        practice ? 'border-l-[#7A5AF8]' : 'border-l-accent'
      )}
    >
      <span className="text-base font-extrabold tabular w-12 flex-shrink-0">{lesson.startTime}</span>
      <span className="flex-1 min-w-0">
        <span className="block font-semibold truncate">{lesson.groupName}</span>
        <span className="flex items-center gap-1 text-xs text-text-secondary truncate">
          <IconUser size={12} className="flex-shrink-0" /> {lesson.teacherName}
        </span>
      </span>
      <span
        className={cn(
          'inline-flex items-center gap-1 h-6 px-2 rounded-full text-[11px] font-semibold flex-shrink-0',
          practice ? 'bg-[#F4F3FF] text-[#5925DC] dark:bg-[#5925DC]/20 dark:text-[#BDB4FE]' : 'bg-accent-bg text-accent'
        )}
      >
        {practice ? <IconCar size={12} /> : <IconBooks size={12} />}
        {practice ? 'Amaliyot' : 'Nazariya'}
      </span>
    </button>
  );
};

export const SchedulePage = () => {
  const { groups, fetchGroups } = useGroupStore();
  const { users, fetchUsers } = useUserStore();
  const user = useAuthStore(state => state.user);
  const navigate = useNavigate();

  useEffect(() => {
    fetchGroups();
    fetchUsers();
  }, [fetchGroups, fetchUsers]);

  const todayIdx = (new Date().getDay() + 6) % 7;
  const [selectedIdx, setSelectedIdx] = useState(todayIdx);
  const dates = useMemo(weekDates, []);

  const lessonsByDay = useMemo(() => {
    const map: Record<string, Lesson[]> = {};
    ALL_DAYS.forEach(d => (map[d.id] = []));
    groups
      .filter(g => g.branchId === user?.branchId && g.status === 'active')
      .forEach(group => {
        const teacherName = users.find(u => u.id === group.teacherId)?.name || "O'qituvchi biriktirilmagan";
        group.schedule.forEach(slot => {
          map[slot.day]?.push({ groupId: group.id, groupName: group.name, teacherName, startTime: slot.startTime, type: slot.type });
        });
      });
    Object.values(map).forEach(list => list.sort((a, b) => a.startTime.localeCompare(b.startTime)));
    return map;
  }, [groups, users, user?.branchId]);

  // Yakshanba faqat unda dars bo'lsa ko'rsatiladi
  const days = ALL_DAYS.filter(d => d.id !== 'sun' || lessonsByDay.sun.length > 0);
  const totalLessons = Object.values(lessonsByDay).reduce((n, l) => n + l.length, 0);
  const selectedDay = ALL_DAYS[selectedIdx] ?? ALL_DAYS[0];
  const openGroup = (id: string) => navigate(`/admin/groups/${id}`);

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4 md:space-y-6">
      <div>
        <h2 className="text-xl md:text-2xl font-bold text-text-primary">Jadval</h2>
        <p className="text-sm text-text-secondary">Haftada {totalLessons} ta dars</p>
      </div>

      {/* Telefon: kunlar chizig'i + tanlangan kun */}
      <div className="md:hidden space-y-3">
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar -mx-4 px-4">
          {days.map(day => {
            const idx = ALL_DAYS.indexOf(day);
            const active = idx === selectedIdx;
            const count = lessonsByDay[day.id].length;
            return (
              <button
                key={day.id}
                type="button"
                onClick={() => setSelectedIdx(idx)}
                className={cn(
                  'press flex-1 min-w-[52px] h-[68px] rounded-2xl border flex flex-col items-center justify-center gap-0.5',
                  active ? 'bg-accent border-accent text-white' : 'bg-bg-card border-border text-text-primary'
                )}
              >
                <span className={cn('text-xs font-semibold', active ? 'text-white/80' : 'text-text-muted')}>{day.short}</span>
                <span className="text-lg font-extrabold tabular leading-none">{dates[idx].getDate()}</span>
                <span className={cn('w-1.5 h-1.5 rounded-full', count ? (active ? 'bg-white' : 'bg-accent') : 'bg-transparent')} />
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between pt-1">
          <h3 className="font-bold">
            {selectedDay.label}
            {selectedIdx === todayIdx && <span className="ml-2 text-xs font-semibold text-accent">Bugun</span>}
          </h3>
          <span className="text-sm text-text-secondary">{lessonsByDay[selectedDay.id].length} ta dars</span>
        </div>

        <div key={selectedIdx} className="stagger space-y-2">
          {lessonsByDay[selectedDay.id].length === 0 ? (
            <div className="bg-bg-card border border-border rounded-2xl py-10 text-center text-text-muted">Bu kunda darslar yo'q</div>
          ) : (
            lessonsByDay[selectedDay.id].map((lesson, i) => (
              <LessonCard key={i} lesson={lesson} onOpen={() => openGroup(lesson.groupId)} />
            ))
          )}
        </div>
      </div>

      {/* Kompyuter: haftalik ustunlar */}
      <div className={cn('stagger hidden md:grid gap-3 md:grid-cols-3', days.length === 7 ? 'xl:grid-cols-7' : 'xl:grid-cols-6')}>
        {days.map(day => {
          const idx = ALL_DAYS.indexOf(day);
          const isToday = idx === todayIdx;
          const list = lessonsByDay[day.id];
          return (
            <div key={day.id} className={cn('bg-bg-base rounded-2xl border p-2.5 flex flex-col gap-2 min-h-[220px]', isToday ? 'border-accent' : 'border-border')}>
              <div className="flex items-center justify-between px-1.5 pt-1 pb-1.5">
                <div>
                  <div className={cn('text-sm font-bold', isToday && 'text-accent')}>{day.label}</div>
                  <div className="text-xs text-text-muted">
                    {dates[idx].getDate()} {MONTHS[dates[idx].getMonth()]}
                    {isToday && ' · Bugun'}
                  </div>
                </div>
                <span className="text-xs font-semibold text-text-secondary bg-bg-card border border-border rounded-full px-2 h-6 inline-flex items-center">{list.length}</span>
              </div>
              {list.length === 0 ? (
                <div className="flex-1 flex items-center justify-center text-sm text-text-muted">Dars yo'q</div>
              ) : (
                list.map((lesson, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => openGroup(lesson.groupId)}
                    className={cn(
                      'text-left bg-bg-card border border-border rounded-xl p-2.5 hover:border-accent/40 transition-colors border-l-[3px]',
                      lesson.type === 'practice' ? 'border-l-[#7A5AF8]' : 'border-l-accent'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold tabular text-sm">{lesson.startTime}</span>
                      <span className="text-[11px] font-semibold text-text-muted">{lesson.type === 'practice' ? 'Amaliyot' : 'Nazariya'}</span>
                    </div>
                    <div className="text-sm font-semibold truncate mt-0.5">{lesson.groupName}</div>
                    <div className="text-xs text-text-secondary truncate flex items-center gap-1">
                      {lesson.teacherName}
                      <IconChevronRight size={12} className="ml-auto text-text-muted flex-shrink-0" />
                    </div>
                  </button>
                ))
              )}
            </div>
          );
        })}
      </div>
    </motion.div>
  );
};

export default SchedulePage;
