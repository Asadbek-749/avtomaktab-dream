import type { Attendance, Group, ScheduleSlot, Student } from '../../types';
import { UZ_MONTHS } from '../../utils/format';

/** Date.getDay() tartibida: 0 = yakshanba */
export const DAY_KEYS: ScheduleSlot['day'][] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
export const DAY_FULL = ['Yakshanba', 'Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba'];
export const DAY_SHORT = ['Ya', 'Du', 'Se', 'Cho', 'Pa', 'Ju', 'Sha'];
/** Dars davomiyligi (daqiqa) — jadvalda tugash vaqti saqlanmaydi */
export const LESSON_MIN = 90;

const pad = (n: number) => String(n).padStart(2, '0');
/** Mahalliy sana kaliti: YYYY-MM-DD (backend shu formatda saqlaydi) */
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const dayTitle = (d: Date) => `${DAY_FULL[d.getDay()]}, ${d.getDate()}-${UZ_MONTHS[d.getMonth()].toLowerCase()}`;
export const shortDate = (d: Date) => `${d.getDate()}-${UZ_MONTHS[d.getMonth()].slice(0, 3).toLowerCase()}`;

export const toMin = (t: string) => { const [h, m] = t.split(':').map(Number); return (h || 0) * 60 + (m || 0); };
export const fromMin = (m: number) => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;
export const timeRange = (start: string) => `${start}–${fromMin(toMin(start) + LESSON_MIN)}`;

export interface Lesson {
  key: string;
  group: Group;
  date: Date;
  dateKey: string;
  start: string;
  type: ScheduleSlot['type'];
  count: number;
  attendance?: Attendance;
  state: 'done' | 'now' | 'next' | 'plan' | 'missed';
}

export const attendanceOf = (attendances: Attendance[], groupId: string, dateKey: string) =>
  attendances.find(a => a.groupId === groupId && String(a.date).slice(0, 10) === dateKey);

/** Berilgan kundagi darslar (vaqt bo'yicha tartiblangan) */
export const lessonsOn = (date: Date, groups: Group[], students: Student[], attendances: Attendance[], now = new Date()): Lesson[] => {
  const key = DAY_KEYS[date.getDay()];
  const dateKey = ymd(date);
  const todayKey = ymd(now);
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const list = groups
    .filter(g => g.status === 'active')
    .flatMap(g => (g.schedule || []).filter(s => s.day === key).map(s => ({ g, s })))
    .sort((a, b) => toMin(a.s.startTime) - toMin(b.s.startTime))
    .map(({ g, s }) => {
      const attendance = attendanceOf(attendances, g.id, dateKey);
      const start = toMin(s.startTime);
      let state: Lesson['state'];
      if (attendance) state = 'done';
      else if (dateKey < todayKey) state = 'missed';
      else if (dateKey > todayKey) state = 'plan';
      else if (nowMin >= start && nowMin < start + LESSON_MIN) state = 'now';
      else if (nowMin >= start + LESSON_MIN) state = 'missed';
      else state = 'plan';
      return {
        key: `${g.id}-${dateKey}-${s.startTime}`,
        group: g, date, dateKey, start: s.startTime, type: s.type,
        count: students.filter(st => st.groupId === g.id && st.status !== 'completed').length,
        attendance, state,
      } as Lesson;
    });
  // bugungi birinchi kutilayotgan darsni "Keyingi" deb belgilash
  if (dateKey === todayKey && !list.some(l => l.state === 'now')) {
    const first = list.find(l => l.state === 'plan');
    if (first) first.state = 'next';
  }
  return list;
};

/** Hozirdan keyingi eng yaqin dars (7 kun ichida) */
export const nextLesson = (groups: Group[], students: Student[], attendances: Attendance[], now = new Date()) => {
  for (let i = 0; i < 7; i++) {
    const d = new Date(now); d.setDate(now.getDate() + i);
    const l = lessonsOn(d, groups, students, attendances, now).find(x => x.state === 'now' || x.state === 'next' || (i > 0 && x.state === 'plan'));
    if (l) {
      const mins = i === 0 ? toMin(l.start) - (now.getHours() * 60 + now.getMinutes()) : null;
      return { lesson: l, inDays: i, mins };
    }
  }
  return null;
};

export const presentCount = (a?: Attendance) => a ? a.records.filter(r => r.present).length : 0;

/** Guruh bo'yicha o'rtacha davomat (%), null — hali dars yo'q */
export const groupAttendancePct = (attendances: Attendance[], groupId: string) => {
  const list = attendances.filter(a => a.groupId === groupId);
  const total = list.reduce((s, a) => s + a.records.length, 0);
  if (!total) return null;
  return Math.round((list.reduce((s, a) => s + presentCount(a), 0) / total) * 100);
};

export const humanIn = (mins: number | null, inDays: number) => {
  if (inDays === 1) return 'ERTAGA';
  if (inDays > 1) return `${inDays} KUNDAN SO'NG`;
  if (mins === null) return '';
  if (mins <= 0) return 'HOZIR DAVOM ETMOQDA';
  if (mins < 60) return `${mins} DAQIQADAN SO'NG`;
  const h = Math.floor(mins / 60), m = mins % 60;
  return `${h} SOAT${m ? ` ${m} DAQIQA` : ''}DAN SO'NG`;
};

export const typeLabel = (t: ScheduleSlot['type']) => (t === 'practice' ? 'Amaliyot' : 'Nazariya');

/** Guruh nomidan qisqa kod: "B-09" → "B-09", "Guruh 2 (...)" → "G2" */
export const shortCode = (name: string) => {
  const code = name.match(/\b[A-ZА-ЯЎҚҒҲ]{1,2}-?\d+\b/);
  if (code) return code[0];
  const num = name.match(/\d+/);
  return num ? `${name.trim().charAt(0).toUpperCase()}${num[0]}` : name.trim().slice(0, 3);
};
