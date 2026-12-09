import { useCallback, useEffect, useState } from 'react';
import { api } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import type { DrivingLesson, Group, Student } from '../../types';
import { UZ_MONTHS } from '../../utils/format';

export const DAY_FULL = ['Yakshanba', 'Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba'];
export const DAY_SHORT = ['Ya', 'Du', 'Se', 'Cho', 'Pa', 'Ju', 'Sha'];
const pad = (n: number) => String(n).padStart(2, '0');
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** Backend sanani ISO (UTC yarim tun) qaytaradi — kun qismini olamiz */
export const lessonDay = (l: DrivingLesson) => String(l.date).slice(0, 10);
export const dayTitle = (d: Date) => `${DAY_FULL[d.getDay()]}, ${d.getDate()}-${UZ_MONTHS[d.getMonth()].toLowerCase()}`;
export const fromKey = (k: string) => new Date(`${k}T00:00:00`);
export const toMin = (t: string) => { const [h, m] = (t || '0:0').split(':').map(Number); return (h || 0) * 60 + (m || 0); };
export const fmtHours = (h: number) => `${Number.isInteger(h) ? h : h.toFixed(1).replace('.', ',')}`;

export const studentName = (l: DrivingLesson, students: Student[]) => {
  const s = students.find(x => x.id === l.studentId);
  if (s) return `${s.firstName} ${s.lastName}`;
  return l.student ? `${l.student.firstName} ${l.student.lastName}` : "O'quvchi";
};

export type LessonState = 'done' | 'next' | 'wait' | 'cancelled' | 'overdue';

/** Bugungi darslar holati: birinchi kutilayotgan reja — "Keyingi" */
export const withStates = (list: DrivingLesson[], now = new Date()) => {
  const today = ymd(now);
  const nowMin = now.getHours() * 60 + now.getMinutes();
  let nextGiven = false;
  return [...list]
    .sort((a, b) => lessonDay(a).localeCompare(lessonDay(b)) || toMin(a.startTime) - toMin(b.startTime))
    .map(l => {
      let state: LessonState;
      if (l.status === 'completed') state = 'done';
      else if (l.status === 'cancelled') state = 'cancelled';
      else if (lessonDay(l) < today || (lessonDay(l) === today && toMin(l.endTime) < nowMin)) state = 'overdue';
      else if (!nextGiven) { state = 'next'; nextGiven = true; }
      else state = 'wait';
      return { lesson: l, state };
    });
};

export const STATE_META: Record<LessonState, { label: string; cls: string }> = {
  done: { label: "O'tildi", cls: 'bg-success/10 text-success' },
  next: { label: 'Keyingi', cls: 'bg-[#F4F3FF] text-[#5925DC]' },
  wait: { label: 'Kutilmoqda', cls: 'bg-bg-hover text-text-secondary' },
  cancelled: { label: 'Bekor qilindi', cls: 'bg-danger/10 text-danger' },
  overdue: { label: 'Yakunlanmagan', cls: 'bg-[#FFFAEB] text-[#B54708]' },
};

/** Instruktor sahifalari uchun umumiy ma'lumotlar */
export const useInstructorData = () => {
  const user = useAuthStore(s => s.user);
  const [students, setStudents] = useState<Student[]>([]);
  const [lessons, setLessons] = useState<DrivingLesson[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    if (!user?.id) return;
    try {
      const [all, ls] = await Promise.all([api.getStudents(), api.getDrivingLessons({ instructorId: user.id })]);
      setStudents(all.filter((s: Student) => s.instructorId === user.id));
      setLessons(ls);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
    // guruh nomlari — ixtiyoriy (ruxsat bo'lmasa jim o'tamiz)
    try { setGroups(await api.getGroups()); } catch { /* ixtiyoriy */ }
  }, [user?.id]);

  useEffect(() => { reload(); }, [reload]);
  return { user, students, lessons, groups, loading, reload };
};

/** Mashqlar va baho izohga yoziladi: "Baho: 4/5 · Mashqlar: a, b · Izoh: ..." */
export const SKILLS = ["Joyidan qo'zg'alish", 'Chorrahada burilish', 'Qator almashtirish', 'Parallel parkovka', "Tepalikda to'xtash"];
export const composeNotes = (grade: number | null, skills: string[], note: string) =>
  [grade ? `Baho: ${grade}/5` : '', skills.length ? `Mashqlar: ${skills.join(', ')}` : '', note.trim() ? `Izoh: ${note.trim()}` : '']
    .filter(Boolean).join(' · ');
export const parseNotes = (notes?: string) => {
  const out = { grade: null as number | null, skills: [] as string[], note: '' };
  if (!notes) return out;
  if (!/Baho:|Mashqlar:|Izoh:/.test(notes)) { out.note = notes; return out; }
  notes.split(' · ').forEach(part => {
    if (part.startsWith('Baho:')) out.grade = Number(part.match(/\d/)?.[0]) || null;
    else if (part.startsWith('Mashqlar:')) out.skills = part.slice(9).split(',').map(s => s.trim()).filter(Boolean);
    else if (part.startsWith('Izoh:')) out.note = part.slice(5).trim();
  });
  return out;
};
