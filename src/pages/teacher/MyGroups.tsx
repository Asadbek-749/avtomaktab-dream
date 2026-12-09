import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { IconCheck, IconX, IconChevronDown } from '@tabler/icons-react';
import { useAuthStore } from '../../store/authStore';
import { useGroupStore } from '../../store/groupStore';
import { useStudentStore } from '../../store/studentStore';
import { useAttendanceStore } from '../../store/attendanceStore';
import { cn } from '../../components/ui/Button';
import { DAY_KEYS, attendanceOf, dayTitle, nextLesson, shortDate, timeRange, typeLabel, ymd } from './teacherUtils';

type Mark = 'p' | 'a' | undefined;
const NEXT: Record<string, Mark> = { u: 'p', p: 'a', a: 'p' };

export const MyGroups = () => {
  const user = useAuthStore(s => s.user);
  const { groups, fetchGroups } = useGroupStore();
  const { students, fetchStudents } = useStudentStore();
  const { attendances, fetchAttendances, addAttendance } = useAttendanceStore();
  const [params, setParams] = useSearchParams();
  const [marks, setMarks] = useState<Record<string, Mark>>({});
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  useEffect(() => { fetchGroups(); fetchStudents(); fetchAttendances(); }, [fetchGroups, fetchStudents, fetchAttendances]);

  const todayKey = ymd(new Date());
  const myGroups = useMemo(
    () => groups.filter(g => g.teacherId === user?.id).sort((a, b) => (a.status === b.status ? a.name.localeCompare(b.name) : a.status === 'active' ? -1 : 1)),
    [groups, user?.id],
  );

  // standart guruh: bugungi keyingi dars, aks holda birinchi faol guruh
  const defaultGroupId = useMemo(() => {
    const n = nextLesson(myGroups, students, attendances);
    return (n && n.inDays === 0 ? n.lesson.group.id : myGroups.find(g => g.status === 'active')?.id) || myGroups[0]?.id || '';
  }, [myGroups, students, attendances]);
  const groupId = params.get('group') || defaultGroupId;
  const dateKey = params.get('date') || todayKey;
  const group = myGroups.find(g => g.id === groupId);
  const date = new Date(`${dateKey}T00:00:00`);
  const existing = group ? attendanceOf(attendances, group.id, dateKey) : undefined;
  const slot = group?.schedule?.find(s => s.day === DAY_KEYS[date.getDay()]);

  const roster = useMemo(() => {
    if (!group) return [];
    const inRecord = new Set(existing?.records.map(r => r.studentId));
    return students
      .filter(s => s.groupId === group.id && (s.status === 'active' || inRecord.has(s.id)))
      .sort((a, b) => `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`));
  }, [students, group, existing]);

  // guruh/sana o'zgarganda belgilarni qayta yuklash
  useEffect(() => {
    const m: Record<string, Mark> = {};
    roster.forEach(s => {
      const r = existing?.records.find(x => x.studentId === s.id);
      m[s.id] = r ? (r.present ? 'p' : 'a') : undefined;
    });
    setMarks(m); setDirty(false); setSaved(false);
  }, [roster, existing]);

  const setQuery = (next: { group?: string; date?: string }) => {
    const p = new URLSearchParams(params);
    if (next.group !== undefined) p.set('group', next.group);
    if (next.date !== undefined) p.set('date', next.date);
    setParams(p, { replace: true });
  };

  const mark = (id: string, v: Mark) => { setMarks(m => ({ ...m, [id]: v })); setDirty(true); setSaved(false); };
  const cycle = (id: string) => mark(id, NEXT[marks[id] ?? 'u']);
  const markAll = () => { setMarks(m => Object.fromEntries(roster.map(s => [s.id, m[s.id] ?? 'p']))); setDirty(true); setSaved(false); };

  const present = roster.filter(s => marks[s.id] === 'p').length;
  const absent = roster.filter(s => marks[s.id] === 'a').length;
  const unmarked = roster.length - present - absent;
  const future = dateKey > todayKey;
  const canSave = !!group && roster.length > 0 && unmarked === 0 && !future && !saving && (dirty || !existing);

  const save = async () => {
    if (!canSave || !group || !user) return;
    setSaving(true);
    try {
      await Promise.resolve(addAttendance({
        groupId: group.id, date: dateKey, teacherId: user.id,
        records: roster.map(s => ({ studentId: s.id, present: marks[s.id] === 'p' })),
      }));
      setSaved(true); setDirty(false);
    } finally { setSaving(false); }
  };

  const recent = useMemo(() => attendances
    .filter(a => a.groupId === groupId)
    .map(a => String(a.date).slice(0, 10))
    .sort((a, b) => b.localeCompare(a))
    .slice(0, 6), [attendances, groupId]);

  const status = future ? 'Kelajakdagi sana uchun davomat olinmaydi'
    : saved ? 'Saqlandi ✓'
    : unmarked ? `${unmarked} o'quvchi belgilanmagan`
    : existing && !dirty ? 'Davomat allaqachon olingan' : 'Hammasi belgilandi';
  const saveLabel = saving ? 'Saqlanmoqda…' : saved ? 'Saqlandi ✓' : existing && !dirty ? 'Saqlangan' : unmarked ? `${unmarked} o'quvchi belgilanmagan` : existing ? "O'zgarishlarni saqlash" : 'Davomatni saqlash';

  if (myGroups.length === 0) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="font-display text-[26px] md:text-[28px] font-extrabold text-text-primary rise">Davomat</h1>
        <div className="bg-bg-card rounded-2xl py-14 text-center text-text-muted font-medium pop">Sizga hali guruh biriktirilmagan</div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 md:gap-5 md:max-w-[960px] pb-[150px] md:pb-0">
      {/* sarlavha */}
      <div className="flex justify-between items-start md:items-end gap-3 flex-wrap rise">
        <div className="min-w-0">
          <h1 className="font-display text-[26px] md:text-[28px] font-extrabold text-text-primary tracking-tight leading-tight">Davomat</h1>
          <p className="text-sm text-text-secondary mt-0.5 md:mt-1 truncate">
            {group?.name} · {dateKey === todayKey ? 'bugun' : dayTitle(date)}{slot ? ` · ${timeRange(slot.startTime)} · ${typeLabel(slot.type)}` : ''}
          </p>
        </div>
        <div className="flex gap-2 items-center w-full md:w-auto">
          {/* mobil guruh tanlash */}
          <button onClick={() => setPickerOpen(o => !o)} aria-expanded={pickerOpen}
            className="md:hidden press flex-1 h-11 px-3 rounded-xl border border-border bg-bg-card flex items-center justify-between gap-2 text-[15px] font-semibold text-text-primary">
            <span className="truncate">{group?.name || 'Guruh'}</span>
            <IconChevronDown size={18} className={cn('text-text-muted transition-transform', pickerOpen && 'rotate-180')} />
          </button>
          <label className="hidden md:flex h-11 pl-3 pr-1 border border-border rounded-[10px] bg-bg-card items-center gap-1 text-sm font-semibold text-text-primary">
            Guruh:
            <select value={groupId} onChange={e => setQuery({ group: e.target.value })} className="h-full bg-transparent pr-2 font-semibold focus:outline-none cursor-pointer">
              {myGroups.map(g => <option key={g.id} value={g.id}>{g.name}{g.status !== 'active' ? ' (tugagan)' : ''}</option>)}
            </select>
          </label>
          <input type="date" aria-label="Sana" value={dateKey} max={todayKey} onChange={e => e.target.value && setQuery({ date: e.target.value })}
            className="h-11 px-3 rounded-xl md:rounded-[10px] border border-border bg-bg-card text-base md:text-sm font-semibold text-text-primary focus:outline-none focus:border-accent" />
        </div>
      </div>

      <AnimatePresence initial={false}>
        {pickerOpen && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="md:hidden overflow-hidden -mt-2">
            <div className="bg-bg-card rounded-2xl p-1.5 flex flex-col">
              {myGroups.map(g => (
                <button key={g.id} onClick={() => { setQuery({ group: g.id }); setPickerOpen(false); }}
                  className={cn('h-12 px-3 rounded-xl flex items-center justify-between text-left text-[15px]', g.id === groupId ? 'bg-accent/10 text-accent font-semibold' : 'text-text-primary')}>
                  <span>{g.name}{g.status !== 'active' && <span className="text-text-muted font-normal"> · tugagan</span>}</span>
                  {g.id === groupId && <IconCheck size={18} />}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* oxirgi darslar */}
      {recent.length > 0 && (
        <div className="flex gap-2 items-center overflow-x-auto -mx-4 px-4 md:mx-0 md:px-0 no-scrollbar fade">
          <span className="text-[13px] text-text-secondary whitespace-nowrap">Oxirgi darslar:</span>
          {recent.map(d => (
            <button key={d} onClick={() => setQuery({ date: d })}
              className={cn('press flex-none h-8 px-3 rounded-full text-[13px] font-semibold border transition-colors',
                d === dateKey ? 'bg-accent text-white border-accent' : 'bg-bg-card text-text-primary border-border hover:bg-bg-hover')}>
              {shortDate(new Date(`${d}T00:00:00`))}
            </button>
          ))}
          {dateKey !== todayKey && (
            <button onClick={() => setQuery({ date: todayKey })} className="press flex-none h-8 px-3 rounded-full text-[13px] font-semibold text-accent">Bugun</button>
          )}
        </div>
      )}

      {group && !slot && !existing && (
        <div className="bg-[#FFFAEB] text-[#93370D] rounded-2xl px-4 py-3 text-sm fade">Bu kunda {group.name} guruhining jadvalda darsi yo'q. Baribir davomat olishingiz mumkin.</div>
      )}

      {/* xulosa */}
      <section className="bg-bg-card md:border md:border-border rounded-2xl p-4 md:px-5 flex flex-col md:flex-row gap-3 md:gap-4 md:items-center rise">
        <div className="md:hidden flex items-center gap-2.5">
          <div className="flex-1 h-2.5 rounded-full bg-bg-hover overflow-hidden flex">
            <motion.div className="h-full bg-success" animate={{ width: `${roster.length ? (present / roster.length) * 100 : 0}%` }} transition={{ duration: 0.35 }} />
            <motion.div className="h-full bg-danger" animate={{ width: `${roster.length ? (absent / roster.length) * 100 : 0}%` }} transition={{ duration: 0.35 }} />
          </div>
          <span className="text-sm font-bold tabular-nums text-text-primary">{present + absent}/{roster.length}</span>
        </div>
        <div className="flex gap-4 md:gap-5 flex-1 flex-wrap text-[13px] md:text-sm text-text-secondary items-center">
          <span><strong className="text-success md:text-lg tabular-nums">{present}</strong> keldi</span>
          <span><strong className="text-danger md:text-lg tabular-nums">{absent}</strong> kelmadi</span>
          <span><strong className="text-text-primary md:text-lg tabular-nums">{unmarked}</strong> belgilanmagan</span>
          <button onClick={markAll} disabled={!unmarked || future} className="md:hidden ml-auto text-sm font-semibold text-accent disabled:opacity-40">Hammasi keldi</button>
        </div>
        <button onClick={markAll} disabled={!unmarked || future}
          className="hidden md:block press h-10 px-3.5 rounded-[10px] border border-border bg-bg-card text-sm font-semibold text-text-primary hover:bg-bg-hover disabled:opacity-40">
          Hammasi keldi
        </button>
      </section>

      {/* mobil kartalar */}
      <div className="md:hidden flex flex-col gap-2">
        {roster.length > 0 && <p className="text-[13px] text-text-secondary">Kartani bosing: keldi → kelmadi</p>}
        {roster.map((s, i) => {
          const m = marks[s.id];
          return (
            <motion.button key={s.id} onClick={() => !future && cycle(s.id)} whileTap={{ scale: 0.98 }}
              aria-label={`${s.firstName} ${s.lastName}: ${m === 'p' ? 'keldi' : m === 'a' ? 'kelmadi' : 'belgilanmagan'}`}
              initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 12) * 0.03 }}
              className={cn('w-full min-h-[60px] px-3.5 py-2 rounded-2xl bg-bg-card flex items-center gap-3 border-[1.5px] transition-colors',
                m === 'p' ? 'border-success' : m === 'a' ? 'border-danger' : 'border-dashed border-border')}>
              <span className={cn('w-9 h-9 flex-none rounded-full flex items-center justify-center transition-colors',
                m === 'p' ? 'bg-success/10 text-success' : m === 'a' ? 'bg-danger/10 text-danger' : 'bg-bg-hover text-text-muted')}>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span key={m ?? 'u'} initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.4, opacity: 0 }} transition={{ duration: 0.15 }}>
                    {m === 'p' ? <IconCheck size={18} stroke={3} /> : m === 'a' ? <IconX size={18} stroke={3} /> : <span className="text-xs font-bold">{i + 1}</span>}
                  </motion.span>
                </AnimatePresence>
              </span>
              <span className="flex-1 text-left text-base font-semibold text-text-primary truncate">{s.firstName} {s.lastName}</span>
              <span className={cn('text-[13px] font-semibold', m === 'p' ? 'text-success' : m === 'a' ? 'text-danger' : 'text-text-muted')}>
                {m === 'p' ? 'Keldi' : m === 'a' ? 'Kelmadi' : 'Belgilanmagan'}
              </span>
            </motion.button>
          );
        })}
      </div>

      {/* desktop ro'yxat */}
      <section className="hidden md:block bg-bg-card border border-border rounded-2xl overflow-hidden rise">
        {roster.map((s, i) => (
          <div key={s.id} className="flex items-center gap-3.5 px-5 py-2.5 border-t border-border/60 first:border-t-0 hover:bg-bg-hover/30 transition-colors">
            <span className="w-6 text-[13px] text-text-muted tabular-nums">{i + 1}</span>
            <span className="flex-1 font-semibold text-[15px] text-text-primary truncate">{s.firstName} {s.lastName}</span>
            <div role="radiogroup" aria-label={`${s.firstName} ${s.lastName}`} className="flex gap-1.5">
              {([['p', 'Keldi', IconCheck], ['a', 'Kelmadi', IconX]] as const).map(([k, label, Icon]) => {
                const on = marks[s.id] === k;
                return (
                  <button key={k} role="radio" aria-checked={on} disabled={future} onClick={() => mark(s.id, k)}
                    className={cn('press h-11 min-w-[104px] px-3 rounded-[10px] text-sm font-semibold border flex items-center justify-center gap-1.5 transition-colors disabled:opacity-40',
                      on ? (k === 'p' ? 'border-success bg-success/10 text-success' : 'border-danger bg-danger/10 text-danger')
                        : 'border-border bg-bg-card text-text-primary hover:bg-bg-hover')}>
                    <Icon size={16} stroke={2.6} />{label}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
        {roster.length === 0 && <div className="py-12 text-center text-text-muted">Bu guruhda o'quvchilar yo'q</div>}
      </section>
      {roster.length === 0 && <div className="md:hidden bg-bg-card rounded-2xl py-12 text-center text-text-muted">Bu guruhda o'quvchilar yo'q</div>}

      {/* desktop saqlash paneli */}
      <div className="hidden md:flex sticky bottom-4 z-10 bg-bg-card border border-border rounded-2xl px-5 py-3.5 justify-between items-center gap-3 shadow-[0_12px_32px_rgba(16,24,40,.12)] rise">
        <span className={cn('text-sm font-semibold', saved || (!unmarked && !future) ? 'text-success' : 'text-[#B54708]')}>{status}</span>
        <button onClick={save} disabled={!canSave}
          className={cn('press h-12 px-6 rounded-[10px] text-[15px] font-bold transition-colors',
            saved ? 'bg-success text-white' : canSave ? 'bg-accent text-white hover:bg-accent/90' : 'bg-bg-hover text-text-muted cursor-not-allowed')}>
          {saving ? 'Saqlanmoqda…' : existing ? "O'zgarishlarni saqlash" : 'Davomatni saqlash'}
        </button>
      </div>

      {/* mobil saqlash */}
      <div className="md:hidden fixed left-0 right-0 bottom-[calc(64px+env(safe-area-inset-bottom))] z-30 px-4 pt-3 pb-3 bg-gradient-to-b from-transparent via-bg-base/90 to-bg-base">
        <button onClick={save} disabled={!canSave}
          className={cn('press w-full h-14 rounded-[14px] text-base font-bold transition-colors',
            saved ? 'bg-success text-white' : canSave ? 'bg-accent text-white' : 'bg-bg-hover text-text-muted')}>
          {future ? 'Kelajakdagi sana' : saveLabel}
        </button>
      </div>
    </div>
  );
};

export default MyGroups;
