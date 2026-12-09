import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { IconPlus, IconChevronLeft, IconPhone, IconCheck, IconCar } from '@tabler/icons-react';
import { api } from '../../services/api';
import type { DrivingLesson, Student } from '../../types';
import { Modal } from '../../components/ui/Modal';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { Button, cn } from '../../components/ui/Button';
import { initials } from '../../components/layout/navConfig';
import {
  SKILLS, STATE_META, composeNotes, dayTitle, fmtHours, fromKey, lessonDay, parseNotes, studentName, toMin,
  useInstructorData, withStates, ymd, type LessonState,
} from './instructorData';

type Filter = 'plan' | 'done' | 'cancelled' | 'all';
const PURPLE = 'bg-[#5925DC] hover:bg-[#4C1FC0] text-white';

export const InstructorLessons = () => {
  const data = useInstructorData();
  const [params, setParams] = useSearchParams();
  const lessonId = params.get('lesson');
  const lesson = data.lessons.find(l => l.id === lessonId);

  const closeParam = (key: string) => { const p = new URLSearchParams(params); p.delete(key); p.delete('student'); setParams(p, { replace: true }); };

  return (
    <>
      {lessonId && lesson
        ? <LessonSession key={lesson.id} lesson={lesson} {...data} onBack={() => closeParam('lesson')} />
        : <LessonList {...data} loadingLesson={!!lessonId && data.loading} />}
      <AddLessonModal
        open={params.get('new') === '1'}
        presetStudent={params.get('student') || ''}
        students={data.students.filter(s => s.status === 'active')}
        instructorId={data.user?.id}
        onClose={() => closeParam('new')}
        onSaved={() => { closeParam('new'); data.reload(); }}
      />
    </>
  );
};

/* ===================== Ro'yxat ===================== */

const LessonList = ({ students, lessons, loading, loadingLesson }: ReturnType<typeof useInstructorData> & { loadingLesson: boolean }) => {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const all = useMemo(() => withStates(lessons), [lessons]);
  const planCount = all.filter(x => x.state === 'next' || x.state === 'wait' || x.state === 'overdue').length;
  const [filter, setFilter] = useState<Filter | null>(null);
  const f: Filter = filter ?? (planCount ? 'plan' : 'done');

  const match = (st: LessonState) =>
    f === 'all' || (f === 'plan' ? ['next', 'wait', 'overdue'].includes(st) : f === 'done' ? st === 'done' : st === 'cancelled');
  const list = all.filter(x => match(x.state));
  if (f !== 'plan') list.reverse();
  const groups = list.reduce<Record<string, typeof list>>((acc, x) => { (acc[lessonDay(x.lesson)] ||= []).push(x); return acc; }, {});
  const today = ymd(new Date());
  const doneHours = lessons.filter(l => l.status === 'completed').reduce((s, l) => s + Number(l.hours || 0), 0);

  const chips: [Filter, string, number][] = [
    ['plan', 'Rejada', planCount],
    ['done', "O'tilgan", all.filter(x => x.state === 'done').length],
    ['cancelled', 'Bekor', all.filter(x => x.state === 'cancelled').length],
    ['all', 'Hammasi', all.length],
  ];
  const openNew = () => { const p = new URLSearchParams(params); p.set('new', '1'); setParams(p, { replace: true }); };

  if (loadingLesson) return <div className="py-16 text-center text-text-muted fade">Yuklanmoqda…</div>;

  return (
    <div className="flex flex-col gap-3.5 md:gap-5 md:max-w-[960px]">
      <div className="flex justify-between items-end gap-3 rise">
        <div>
          <h1 className="font-display text-2xl md:text-[28px] font-extrabold text-text-primary tracking-tight">Haydash darslari</h1>
          <p className="text-sm md:text-[15px] text-text-secondary mt-0.5 md:mt-1">Jami {fmtHours(doneHours)} soat o'tilgan</p>
        </div>
        <Button onClick={openNew} className={cn('hidden md:inline-flex gap-2', PURPLE)}><IconPlus size={18} /> Dars qo'shish</Button>
      </div>

      <div className="flex gap-2 overflow-x-auto -mx-4 px-4 md:mx-0 md:px-0 no-scrollbar fade">
        {chips.map(([k, label, n]) => (
          <button key={k} aria-pressed={f === k} onClick={() => setFilter(k)}
            className={cn('press flex-none h-[38px] px-3.5 rounded-full text-sm font-semibold flex items-center gap-1.5 border transition-colors',
              f === k ? 'bg-text-primary text-bg-card border-text-primary' : 'bg-bg-card text-text-primary border-border hover:bg-bg-hover')}>
            {label}<span className="text-xs font-bold opacity-70">{n}</span>
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={f} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="flex flex-col gap-[18px]">
          {Object.entries(groups).map(([day, items]) => (
            <section key={day} className="flex flex-col gap-2">
              <h2 className={cn('text-sm font-bold px-1', day === today ? 'text-[#5925DC]' : 'text-text-secondary')}>
                {day === today ? 'Bugun · ' : ''}{dayTitle(fromKey(day))}
              </h2>
              <div className="flex flex-col gap-2 md:bg-bg-card md:border md:border-border md:rounded-2xl md:p-2 stagger">
                {items.map(({ lesson: l, state }) => (
                  <button key={l.id} onClick={() => navigate(`/instructor/lessons?lesson=${l.id}`)}
                    className={cn('press bg-bg-card md:bg-transparent rounded-[14px] md:rounded-xl p-3.5 md:px-3 md:py-3 flex items-center gap-3 text-left border-[1.5px] md:border-0 md:hover:bg-bg-hover/60 transition-colors',
                      state === 'next' ? 'border-[#7A5AF8]' : 'border-transparent', (state === 'done' || state === 'cancelled') && 'opacity-70')}>
                    <span className="w-10 h-10 rounded-full bg-[#F4F3FF] text-[#5925DC] flex items-center justify-center font-bold text-sm flex-none">{initials(studentName(l, students))}</span>
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-[15px] text-text-primary truncate">{studentName(l, students)}</div>
                      <div className="text-[13px] text-text-secondary tabular-nums">{l.startTime}–{l.endTime} · {fmtHours(Number(l.hours))} soat</div>
                    </div>
                    <span className={cn('text-xs font-semibold px-2 py-[3px] rounded-full whitespace-nowrap', STATE_META[state].cls)}>{STATE_META[state].label}</span>
                  </button>
                ))}
              </div>
            </section>
          ))}
          {!loading && list.length === 0 && (
            <div className="bg-bg-card rounded-2xl py-14 text-center text-text-muted font-medium pop">
              {f === 'plan' ? "Rejalashtirilgan dars yo'q" : 'Darslar topilmadi'}
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      <button onClick={openNew} className="md:hidden press fixed right-4 bottom-[88px] z-30 h-[52px] pl-4 pr-5 rounded-2xl bg-[#5925DC] text-white font-bold text-[15px] flex items-center gap-2 shadow-[0_8px_20px_rgba(89,37,220,.35)] pop">
        <IconPlus size={20} stroke={2.4} /> Dars
      </button>
    </div>
  );
};

/* ===================== Dars o'tkazish ===================== */

const runKey = (id: string) => `lesson-run-${id}`;
const clock = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const mm = String(m).padStart(2, '0'), ss = String(sec).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
};

const LessonSession = ({ lesson, students, lessons, user, reload, onBack }: ReturnType<typeof useInstructorData> & { lesson: DrivingLesson; onBack: () => void }) => {
  const student = students.find(s => s.id === lesson.studentId);
  const parsed = parseNotes(lesson.notes);
  const completed = lesson.status === 'completed';
  const cancelled = lesson.status === 'cancelled';
  const [startedAt, setStartedAt] = useState<number | null>(() => Number(localStorage.getItem(runKey(lesson.id))) || null);
  const [finishedAt, setFinishedAt] = useState<number | null>(null);
  const [tick, setTick] = useState(Date.now());
  const [skills, setSkills] = useState<string[]>(parsed.skills);
  const [grade, setGrade] = useState<number | null>(parsed.grade);
  const [note, setNote] = useState(parsed.note);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);

  const phase: 'idle' | 'run' | 'review' | 'done' | 'cancelled' =
    cancelled ? 'cancelled' : completed ? 'done' : finishedAt ? 'review' : startedAt ? 'run' : 'idle';

  useEffect(() => {
    if (phase !== 'run') return;
    const t = setInterval(() => setTick(Date.now()), 1000);
    return () => clearInterval(t);
  }, [phase]);

  const nth = lessons.filter(l => l.studentId === lesson.studentId && l.status === 'completed' &&
    (lessonDay(l) < lessonDay(lesson) || (lessonDay(l) === lessonDay(lesson) && toMin(l.startTime) < toMin(lesson.startTime)))).length + 1;
  const planMin = Math.round(Number(lesson.hours || 0) * 60);
  const elapsed = phase === 'run' ? tick - (startedAt || tick) : phase === 'review' ? (finishedAt || 0) - (startedAt || 0) : 0;
  const car = [user?.carModel, user?.carNumber].filter(Boolean).join(' ');

  const start = () => { const t = Date.now(); localStorage.setItem(runKey(lesson.id), String(t)); setStartedAt(t); setTick(t); };
  const reset = () => { localStorage.removeItem(runKey(lesson.id)); setStartedAt(null); setFinishedAt(null); };
  const toggleSkill = (k: string) => { setSkills(s => (s.includes(k) ? s.filter(x => x !== k) : [...s, k])); setSaved(false); };

  const put = async (body: Record<string, unknown>) => {
    setSaving(true);
    try { await api.updateDrivingLesson(lesson.id, body); await reload(); setSaved(true); return true; }
    catch { alert("Saqlashda xatolik yuz berdi"); return false; }
    finally { setSaving(false); }
  };
  const complete = async () => {
    if (await put({ status: 'completed', notes: composeNotes(grade, skills, note) })) localStorage.removeItem(runKey(lesson.id));
  };
  const saveNotes = () => put({ notes: composeNotes(grade, skills, note) });
  const cancel = async () => { setCancelOpen(false); if (await put({ status: 'cancelled' })) localStorage.removeItem(runKey(lesson.id)); };

  const timerCls = phase === 'run' ? 'bg-[#5925DC] text-white' : phase === 'done' || phase === 'review' ? 'bg-success/10 text-success' : phase === 'cancelled' ? 'bg-danger/10 text-danger' : 'bg-bg-card text-text-primary';
  const phaseLabel = { idle: 'Dars boshlanmagan', run: 'Dars davom etmoqda', review: 'Dars yakunlandi — saqlang', done: "Dars o'tildi", cancelled: 'Dars bekor qilingan' }[phase];

  return (
    <div className="flex flex-col gap-3.5 md:gap-5 md:max-w-[720px] pb-[120px] md:pb-0">
      {/* sarlavha */}
      <div className="flex items-center gap-2 -mx-1 rise">
        <button onClick={onBack} aria-label="Orqaga" className="press w-11 h-11 rounded-xl flex items-center justify-center text-text-primary hover:bg-bg-hover flex-none">
          <IconChevronLeft size={24} />
        </button>
        <div className="flex-1 min-w-0">
          <div className="font-bold text-base md:text-xl text-text-primary truncate">{studentName(lesson, students)}</div>
          <div className="text-[13px] text-text-secondary truncate">{nth}-dars · {dayTitle(fromKey(lessonDay(lesson)))}, {lesson.startTime}–{lesson.endTime}</div>
        </div>
        {student?.phone && (
          <a href={`tel:${student.phone}`} aria-label="Qo'ng'iroq qilish" className="press w-11 h-11 rounded-full bg-success/10 text-success flex items-center justify-center flex-none">
            <IconPhone size={20} />
          </a>
        )}
      </div>

      {/* taymer */}
      <motion.section layout className={cn('rounded-2xl p-5 text-center flex flex-col gap-1 transition-colors duration-500 pop', timerCls)}>
        <div className="text-[13px] font-semibold opacity-85">{phaseLabel}</div>
        <div className="font-display text-5xl font-extrabold tabular-nums leading-tight">
          {phase === 'done' ? `${fmtHours(Number(lesson.hours))} soat` : phase === 'cancelled' ? '—' : clock(elapsed)}
        </div>
        <div className="text-[13px] opacity-85 flex items-center justify-center gap-1.5">
          Reja: {planMin} daqiqa{car && <><span>·</span><IconCar size={14} />{car}</>}
        </div>
        {phase === 'run' && planMin > 0 && (
          <div className="h-1.5 rounded-full bg-white/20 overflow-hidden mt-2">
            <div className="h-full bg-white rounded-full transition-[width] duration-1000 ease-linear" style={{ width: `${Math.min(100, (elapsed / 60000 / planMin) * 100)}%` }} />
          </div>
        )}
      </motion.section>

      {student && (
        <div className="text-[13px] text-text-secondary px-1 fade">
          Haydash soatlari: <b className="text-text-primary tabular-nums">{fmtHours(Number(student.drivingHoursDone || 0))} / {student.drivingHoursRequired || 20}</b>
          {Math.max(0, Number(student.coursePrice || 0) - Number(student.paidAmount || 0)) > 0 && <span className="text-[#B54708]"> · qarzi bor</span>}
        </div>
      )}

      {!cancelled && (
        <>
          {/* mashqlar */}
          <section className="bg-bg-card md:border md:border-border rounded-2xl p-4 flex flex-col gap-2 rise">
            <div className="flex justify-between items-center">
              <h2 className="font-display text-base font-bold text-text-primary">Mashqlar</h2>
              <span className="text-[13px] text-text-secondary tabular-nums">{skills.filter(s => SKILLS.includes(s)).length} / {SKILLS.length}</span>
            </div>
            {SKILLS.map(k => {
              const on = skills.includes(k);
              return (
                <button key={k} onClick={() => toggleSkill(k)} aria-pressed={on}
                  className={cn('press flex items-center gap-3 min-h-[52px] px-3 rounded-xl text-left border transition-colors',
                    on ? 'border-[#7A5AF8] bg-[#F4F3FF] dark:bg-[#5925DC]/15' : 'border-border bg-bg-card hover:bg-bg-hover')}>
                  <span className={cn('w-6 h-6 rounded-md flex-none flex items-center justify-center border-2 transition-colors',
                    on ? 'border-[#5925DC] bg-[#5925DC] text-white' : 'border-border')}>
                    <AnimatePresence>{on && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}><IconCheck size={14} stroke={3.2} /></motion.span>}</AnimatePresence>
                  </span>
                  <span className="text-[15px] font-medium text-text-primary">{k}</span>
                </button>
              );
            })}
          </section>

          {/* baho */}
          <section className="bg-bg-card md:border md:border-border rounded-2xl p-4 flex flex-col gap-2.5 rise">
            <h2 className="font-display text-base font-bold text-text-primary">Baho</h2>
            <div role="radiogroup" aria-label="Baho" className="flex gap-2">
              {[1, 2, 3, 4, 5].map(v => (
                <button key={v} role="radio" aria-checked={grade === v} onClick={() => { setGrade(g => (g === v ? null : v)); setSaved(false); }}
                  className={cn('press flex-1 h-[52px] rounded-xl font-display text-xl font-extrabold border transition-colors',
                    grade === v ? 'border-[#5925DC] bg-[#5925DC] text-white' : 'border-border bg-bg-card text-text-primary hover:bg-bg-hover')}>
                  {v}
                </button>
              ))}
            </div>
            <textarea value={note} onChange={e => { setNote(e.target.value); setSaved(false); }} rows={3} placeholder="Izoh: masalan, «Chapga burilishda ko'zguga qarashni unutadi»"
              className="min-h-[76px] border border-border rounded-xl p-3 text-base md:text-[15px] bg-bg-card text-text-primary resize-y focus:outline-none focus:border-[#7A5AF8]" />
          </section>
        </>
      )}

      {/* amallar */}
      <div className="md:sticky md:bottom-4 fixed md:static left-0 right-0 bottom-[calc(64px+env(safe-area-inset-bottom))] z-30 px-4 md:px-0 py-3 md:py-0 bg-bg-card md:bg-transparent border-t border-border md:border-0">
        <div className="md:bg-bg-card md:border md:border-border md:rounded-2xl md:p-3 md:shadow-[0_12px_32px_rgba(16,24,40,.12)] flex gap-2.5">
          {phase === 'idle' && (<>
            <button onClick={() => setCancelOpen(true)} className="press h-14 px-4 rounded-[14px] border border-border text-[15px] font-semibold text-danger hover:bg-danger/5">Bekor</button>
            <button onClick={start} className={cn('press flex-1 h-14 rounded-[14px] text-[17px] font-bold', PURPLE)}>Darsni boshlash</button>
          </>)}
          {phase === 'run' && (
            <button onClick={() => setFinishedAt(Date.now())} className="press flex-1 h-14 rounded-[14px] bg-[#B42318] hover:bg-[#912018] text-white text-[17px] font-bold">Darsni yakunlash</button>
          )}
          {phase === 'review' && (<>
            <button onClick={reset} className="press flex-1 h-14 rounded-[14px] border border-border bg-bg-card text-base font-semibold text-text-primary">Qaytadan</button>
            <button onClick={complete} disabled={saving} className="press flex-[2] h-14 rounded-[14px] bg-success text-white text-base font-bold disabled:opacity-60">
              {saving ? 'Saqlanmoqda…' : 'Saqlash ✓'}
            </button>
          </>)}
          {phase === 'done' && (
            <button onClick={saveNotes} disabled={saving || saved} className={cn('press flex-1 h-14 rounded-[14px] text-base font-bold transition-colors',
              saved ? 'bg-success text-white' : 'bg-accent text-white disabled:opacity-60')}>
              {saving ? 'Saqlanmoqda…' : saved ? 'Saqlandi ✓' : 'Izohni saqlash'}
            </button>
          )}
          {phase === 'cancelled' && (
            <button onClick={onBack} className="press flex-1 h-14 rounded-[14px] border border-border bg-bg-card text-base font-semibold text-text-primary">Darslarga qaytish</button>
          )}
        </div>
      </div>

      <ConfirmModal isOpen={cancelOpen} message="Bu dars bekor qilinsinmi? O'quvchining soatlariga qo'shilmaydi." onClose={() => setCancelOpen(false)} onConfirm={cancel} />
    </div>
  );
};

/* ===================== Yangi dars ===================== */

const inputCls = 'h-11 w-full rounded-[10px] border border-border bg-bg-card px-3 text-base md:text-sm text-text-primary focus:outline-none focus:border-[#7A5AF8]';

const AddLessonModal = ({ open, presetStudent, students, instructorId, onClose, onSaved }: {
  open: boolean; presetStudent: string; students: Student[]; instructorId?: string; onClose: () => void; onSaved: () => void;
}) => {
  const today = ymd(new Date());
  const [form, setForm] = useState({ studentId: '', date: today, startTime: '10:00', endTime: '11:30', hours: 1.5, status: 'scheduled' as 'scheduled' | 'completed' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) { setForm(f => ({ ...f, studentId: presetStudent || f.studentId, date: today, status: 'scheduled' })); setError(''); }
  }, [open, presetStudent, today]);

  const set = (patch: Partial<typeof form>) => setForm(f => {
    const n = { ...f, ...patch };
    if (patch.startTime !== undefined || patch.endTime !== undefined) {
      const diff = (toMin(n.endTime) - toMin(n.startTime)) / 60;
      if (diff > 0) n.hours = Math.round(diff * 2) / 2;
    }
    if (n.date > today) n.status = 'scheduled';
    return n;
  });
  const sel = students.find(s => s.id === form.studentId);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.studentId) return setError("O'quvchini tanlang");
    if (toMin(form.endTime) <= toMin(form.startTime)) return setError("Tugash vaqti boshlanishdan keyin bo'lishi kerak");
    if (!(form.hours > 0 && form.hours <= 10)) return setError("Davomiylik 0,5–10 soat oralig'ida bo'lishi kerak");
    setSaving(true);
    try {
      await api.addDrivingLesson({ ...form, instructorId });
      onSaved();
    } catch { setError('Xatolik yuz berdi'); }
    finally { setSaving(false); }
  };

  return (
    <Modal isOpen={open} onClose={onClose} title="Yangi haydash darsi">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <div role="radiogroup" aria-label="Dars turi" className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-bg-hover">
          {([['scheduled', 'Rejalashtirish'], ['completed', "O'tilgan dars"]] as const).map(([k, label]) => (
            <button key={k} type="button" role="radio" aria-checked={form.status === k} disabled={k === 'completed' && form.date > today}
              onClick={() => set({ status: k })}
              className={cn('relative h-10 rounded-lg text-sm font-semibold transition-colors disabled:opacity-40', form.status === k ? 'text-text-primary' : 'text-text-secondary')}>
              {form.status === k && <motion.span layoutId="lesson-kind" className="absolute inset-0 rounded-lg bg-bg-card shadow-sm" />}
              <span className="relative">{label}</span>
            </button>
          ))}
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-text-primary">O'quvchi</span>
          <select value={form.studentId} onChange={e => set({ studentId: e.target.value })} className={inputCls}>
            <option value="">O'quvchini tanlang</option>
            {students.map(s => (
              <option key={s.id} value={s.id}>
                {s.firstName} {s.lastName} — {fmtHours(Math.max(0, (s.drivingHoursRequired || 20) - (s.drivingHoursDone || 0)))} soat qoldi
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-text-primary">Sana</span>
          <input type="date" value={form.date} min={form.status === 'scheduled' ? today : undefined} max={form.status === 'completed' ? today : undefined}
            onChange={e => e.target.value && set({ date: e.target.value })} className={inputCls} />
        </label>

        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-text-primary">Boshlanish</span>
            <input type="time" value={form.startTime} onChange={e => set({ startTime: e.target.value })} className={inputCls} />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-text-primary">Tugash</span>
            <input type="time" value={form.endTime} onChange={e => set({ endTime: e.target.value })} className={inputCls} />
          </label>
          <label className="flex flex-col gap-1.5 col-span-2 md:col-span-1">
            <span className="text-sm font-medium text-text-primary">Soat</span>
            <input type="number" step="0.5" min="0.5" max="10" value={form.hours} onChange={e => set({ hours: Number(e.target.value) })} className={inputCls} />
          </label>
        </div>

        {sel && form.status === 'completed' && (
          <p className="text-[13px] text-text-secondary fade">
            Saqlangach {sel.firstName}ning soatlari: {fmtHours(Number(sel.drivingHoursDone || 0))} → <b className="text-text-primary">{fmtHours(Number(sel.drivingHoursDone || 0) + form.hours)}</b> / {sel.drivingHoursRequired || 20}
          </p>
        )}
        {error && <p className="text-sm text-danger fade">{error}</p>}

        <div className="flex justify-end gap-3 mt-2">
          <Button variant="outline" type="button" onClick={onClose}>Bekor qilish</Button>
          <Button type="submit" disabled={saving} className={PURPLE}>{saving ? 'Saqlanmoqda…' : 'Saqlash'}</Button>
        </div>
      </form>
    </Modal>
  );
};

export default InstructorLessons;
