import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { IconPhone, IconSearch, IconPlus } from '@tabler/icons-react';
import { cn } from '../../components/ui/Button';
import { initials } from '../../components/layout/navConfig';
import { DAY_SHORT, fmtHours, fromKey, lessonDay, toMin, useInstructorData, ymd } from './instructorData';

type Filter = 'active' | 'completed' | 'all';
const ease = [0.16, 1, 0.3, 1] as const;

export const InstructorStudents = () => {
  const { students, lessons, groups, loading } = useInstructorData();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('active');
  const today = ymd(new Date());

  const nextOf = (id: string) => lessons
    .filter(l => l.studentId === id && l.status === 'scheduled' && lessonDay(l) >= today)
    .sort((a, b) => lessonDay(a).localeCompare(lessonDay(b)) || toMin(a.startTime) - toMin(b.startTime))[0];

  const q = query.trim().toLowerCase();
  const base = students.filter(s => !q || `${s.firstName} ${s.lastName} ${s.phone}`.toLowerCase().includes(q));
  const counts = { active: base.filter(s => s.status === 'active').length, completed: base.filter(s => s.status !== 'active').length, all: base.length };
  const rows = base
    .filter(s => filter === 'all' || (filter === 'active' ? s.status === 'active' : s.status !== 'active'))
    .map(s => ({ s, next: nextOf(s.id) }))
    .sort((a, b) => {
      const ak = a.next ? `${lessonDay(a.next)} ${a.next.startTime}` : '9';
      const bk = b.next ? `${lessonDay(b.next)} ${b.next.startTime}` : '9';
      return ak.localeCompare(bk) || a.s.firstName.localeCompare(b.s.firstName);
    });

  const chips: [Filter, string][] = [['active', 'Faol'], ['completed', 'Tugatgan'], ['all', 'Hammasi']];

  return (
    <div className="flex flex-col gap-3.5 md:gap-5">
      <div className="flex justify-between items-end gap-3 flex-wrap rise">
        <div>
          <h1 className="font-display text-2xl md:text-[28px] font-extrabold text-text-primary tracking-tight">O'quvchilarim</h1>
          <p className="hidden md:block text-[15px] text-text-secondary mt-1">Sizga biriktirilgan o'quvchilar va haydash soatlari</p>
        </div>
        <div className="relative w-full md:w-72">
          <IconSearch size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
          <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Qidirish"
            className="w-full h-11 pl-10 pr-3 rounded-xl border border-border bg-bg-card text-base md:text-sm text-text-primary focus:outline-none focus:border-[#7A5AF8]" />
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto -mx-4 px-4 md:mx-0 md:px-0 no-scrollbar fade">
        {chips.map(([k, label]) => (
          <button key={k} aria-pressed={filter === k} onClick={() => setFilter(k)}
            className={cn('press flex-none h-[38px] px-3.5 rounded-full text-sm font-semibold flex items-center gap-1.5 border transition-colors',
              filter === k ? 'bg-text-primary text-bg-card border-text-primary' : 'bg-bg-card text-text-primary border-border hover:bg-bg-hover')}>
            {label}<span className="text-xs font-bold opacity-70">{counts[k]}</span>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[repeat(auto-fill,minmax(320px,1fr))] gap-2.5 md:gap-4 stagger">
        {rows.map(({ s, next }, i) => {
          const req = s.drivingHoursRequired || 20;
          const done = Number(s.drivingHoursDone || 0);
          const pct = Math.min(100, (done / req) * 100);
          const left = Math.max(0, req - done);
          const debt = Math.max(0, Number(s.coursePrice || 0) - Number(s.paidAmount || 0));
          const group = groups.find(g => g.id === s.groupId)?.name;
          const nextLabel = next
            ? (lessonDay(next) === today ? `bugun ${next.startTime}` : `${DAY_SHORT[fromKey(lessonDay(next)).getDay()]} ${next.startTime}`)
            : 'reja yo\'q';
          const note = s.status !== 'active' ? null
            : debt > 0 ? 'Qarzi bor — dars oldidan adminga eslating'
            : left > 0 && left <= 2 ? `Imtihonga tayyor — ${fmtHours(left)} soat qoldi`
            : left === 0 ? 'Haydash soatlari tugadi' : null;
          return (
            <div key={s.id} className="lift bg-bg-card md:border md:border-border rounded-2xl p-3.5 md:p-4 flex flex-col gap-2.5">
              <div className="flex items-center gap-3">
                <span className="w-11 h-11 rounded-full bg-[#F4F3FF] text-[#5925DC] flex items-center justify-center font-bold flex-none">{initials(`${s.firstName} ${s.lastName}`)}</span>
                <div className="flex-1 min-w-0">
                  <div className="font-bold text-[15px] text-text-primary truncate">{s.firstName} {s.lastName}</div>
                  <div className="text-[13px] text-text-secondary truncate">{group ? `${group} · ` : ''}keyingi: {nextLabel}</div>
                </div>
                {s.phone && (
                  <a href={`tel:${s.phone}`} aria-label={`${s.firstName}ga qo'ng'iroq`} className="press w-11 h-11 rounded-full bg-success/10 text-success flex items-center justify-center flex-none">
                    <IconPhone size={20} />
                  </a>
                )}
              </div>
              <div>
                <div className="flex justify-between text-[13px] mb-1.5">
                  <span className="text-text-secondary">Haydash soatlari</span>
                  <strong className="tabular-nums text-text-primary">{fmtHours(done)} / {req}</strong>
                </div>
                <div className="h-2 rounded-full bg-bg-hover overflow-hidden">
                  <motion.div className={cn('h-full rounded-full', pct >= 100 ? 'bg-success' : 'bg-[#7A5AF8]')}
                    initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.8, ease, delay: 0.1 + Math.min(i, 10) * 0.04 }} />
                </div>
              </div>
              {note && <div className={cn('text-[13px] px-2.5 py-2 rounded-[10px]', debt > 0 ? 'bg-[#FFFAEB] text-[#93370D]' : 'bg-success/10 text-success')}>{note}</div>}
              {s.status === 'active' && (
                <button onClick={() => navigate(`/instructor/lessons?new=1&student=${s.id}`)}
                  className="press self-start h-9 px-3 rounded-lg text-[13px] font-semibold text-[#5925DC] hover:bg-[#F4F3FF] flex items-center gap-1.5 -ml-1">
                  <IconPlus size={16} /> Dars rejalashtirish
                </button>
              )}
            </div>
          );
        })}
      </div>
      {!loading && rows.length === 0 && (
        <div className="bg-bg-card rounded-2xl py-14 text-center text-text-muted font-medium pop">
          {q ? 'Hech narsa topilmadi' : "O'quvchilar biriktirilmagan"}
        </div>
      )}
    </div>
  );
};

export default InstructorStudents;
