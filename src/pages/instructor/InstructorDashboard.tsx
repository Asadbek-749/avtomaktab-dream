import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { IconPhone, IconPlus, IconCar } from '@tabler/icons-react';
import { CountUp } from '../../components/ui/CountUp';
import { cn } from '../../components/ui/Button';
import { initials } from '../../components/layout/navConfig';
import { STATE_META, dayTitle, fmtHours, lessonDay, studentName, useInstructorData, withStates, ymd } from './instructorData';

export const InstructorDashboard = () => {
  const { user, students, lessons, loading } = useInstructorData();
  const navigate = useNavigate();
  const now = new Date();
  const today = ymd(now);

  const active = students.filter(s => s.status === 'active');
  const todayList = withStates(lessons.filter(l => lessonDay(l) === today), now);
  const upcoming = withStates(lessons.filter(l => l.status === 'scheduled' && lessonDay(l) >= today), now);
  const next = todayList.find(x => x.state === 'next') ?? upcoming.find(x => x.state === 'next' || x.state === 'wait');
  const nextStudent = next ? students.find(s => s.id === next.lesson.studentId) : undefined;

  const monday = new Date(now); monday.setHours(0, 0, 0, 0); monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  const weekHours = lessons
    .filter(l => l.status === 'completed' && lessonDay(l) >= ymd(monday) && lessonDay(l) <= today)
    .reduce((s, l) => s + Number(l.hours || 0), 0);
  const firstName = (user?.name || '').split(' ')[0] || 'Instruktor';
  const car = [user?.carModel, user?.carNumber].filter(Boolean).join(' · ');
  const gear = user?.transmission === 'auto' ? 'Avtomat' : user?.transmission === 'manual' ? 'Mexanika' : '';

  const kpis = [
    { label: 'bugun', full: 'Bugungi darslar', value: todayList.filter(x => x.state !== 'cancelled').length },
    { label: "o'quvchi", full: "Faol o'quvchilar", value: active.length },
    { label: 'soat bu hafta', full: 'Bu hafta (soat)', value: weekHours },
  ];

  return (
    <div className="flex flex-col gap-3.5 md:gap-6 -mx-4 -mt-4 md:mx-0 md:mt-0">
      {/* hero */}
      <header className="bg-brand text-white px-5 pt-5 pb-16 md:rounded-2xl md:p-7 md:pb-20 relative overflow-hidden rise">
        <div aria-hidden className="absolute -right-20 -top-24 w-72 h-72 rounded-full bg-white/[0.05]" />
        <div className="relative flex justify-between items-center gap-3">
          <div className="min-w-0">
            <div className="text-[13px] text-[#C7D2FE]">{dayTitle(now)}</div>
            <h1 className="font-display text-[22px] md:text-[28px] font-extrabold mt-0.5 truncate">Salom, {firstName}</h1>
          </div>
          <span className="w-11 h-11 md:w-12 md:h-12 rounded-full bg-white/[0.14] flex items-center justify-center font-bold flex-none">{initials(user?.name)}</span>
        </div>
        {(car || gear) && (
          <div className="relative mt-3.5 flex items-center gap-2 text-[13px] text-[#C7D2FE]">
            <IconCar size={16} />{car}{car && gear ? ' · ' : ''}{gear}
          </div>
        )}
      </header>

      <div className="px-4 md:px-0 -mt-12 md:-mt-16 relative flex flex-col md:grid md:grid-cols-[1.3fr_1fr] gap-3.5 md:gap-5">
        {/* keyingi dars */}
        <section className="bg-bg-card rounded-2xl p-[18px] md:p-6 shadow-[0_8px_24px_rgba(16,24,40,.08)] flex flex-col gap-3 pop">
          {next ? (
            <>
              <div className="text-xs font-bold text-[#5925DC] tracking-wide">
                KEYINGI DARS · {lessonDay(next.lesson) === today ? next.lesson.startTime : `${dayTitle(new Date(`${lessonDay(next.lesson)}T00:00:00`)).toUpperCase()}, ${next.lesson.startTime}`}
              </div>
              <div className="flex gap-3 items-center">
                <span className="w-12 h-12 rounded-full bg-[#F4F3FF] text-[#5925DC] flex items-center justify-center font-bold flex-none">{initials(studentName(next.lesson, students))}</span>
                <div className="flex-1 min-w-0">
                  <div className="font-bold text-base text-text-primary truncate">{studentName(next.lesson, students)}</div>
                  <div className="text-[13px] text-text-secondary">
                    {next.lesson.startTime}–{next.lesson.endTime} · {fmtHours(Number(next.lesson.hours))} soat
                    {nextStudent ? ` · ${fmtHours(nextStudent.drivingHoursDone || 0)}/${nextStudent.drivingHoursRequired || 20}` : ''}
                  </div>
                </div>
                {nextStudent?.phone && (
                  <a href={`tel:${nextStudent.phone}`} aria-label="Qo'ng'iroq qilish" className="press w-11 h-11 rounded-full bg-success/10 text-success flex items-center justify-center flex-none">
                    <IconPhone size={20} />
                  </a>
                )}
              </div>
              <button onClick={() => navigate(`/instructor/lessons?lesson=${next.lesson.id}`)}
                className="press h-[52px] rounded-xl bg-[#5925DC] hover:bg-[#4C1FC0] text-white text-base font-bold transition-colors">
                Darsni boshlash
              </button>
            </>
          ) : (
            <>
              <div className="text-xs font-bold text-[#5925DC] tracking-wide">KEYINGI DARS</div>
              <p className="text-sm text-text-secondary">{loading ? 'Yuklanmoqda…' : "Rejalashtirilgan dars yo'q."}</p>
              <button onClick={() => navigate('/instructor/lessons?new=1')}
                className="press h-[52px] rounded-xl border border-[#5925DC]/40 text-[#5925DC] text-base font-bold flex items-center justify-center gap-2 hover:bg-[#F4F3FF]">
                <IconPlus size={18} /> Dars rejalashtirish
              </button>
            </>
          )}
        </section>

        {/* KPI */}
        <div className="grid grid-cols-3 gap-2.5 md:gap-4 md:content-end stagger">
          {kpis.map(k => (
            <div key={k.label} className="lift bg-bg-card md:border md:border-border rounded-[14px] md:rounded-2xl p-3 md:p-5 text-center md:text-left">
              <div className="hidden md:block text-sm text-text-secondary">{k.full}</div>
              <div className="font-display text-[22px] md:text-[26px] font-extrabold tabular-nums text-text-primary md:mt-1">
                <CountUp value={k.value} format={n => fmtHours(Math.round(n * 10) / 10)} />
              </div>
              <div className="md:hidden text-xs text-text-secondary">{k.label}</div>
            </div>
          ))}
        </div>

        {/* bugungi darslar */}
        <section className="md:col-span-2 flex flex-col gap-2.5 md:bg-bg-card md:border md:border-border md:rounded-2xl md:p-5">
          <div className="flex justify-between items-center mt-1.5 md:mt-0">
            <h2 className="font-display text-[17px] md:text-lg font-bold text-text-primary">Bugungi darslar</h2>
            <Link to="/instructor/lessons" className="text-sm font-semibold text-accent hover:underline">Barchasi</Link>
          </div>
          <div className="flex flex-col gap-2.5 stagger">
            {todayList.map(({ lesson: l, state }) => (
              <button key={l.id} onClick={() => navigate(`/instructor/lessons?lesson=${l.id}`)}
                className={cn('press bg-bg-card md:bg-bg-hover/40 rounded-[14px] p-3.5 flex items-center gap-3 text-left transition-opacity border-[1.5px]',
                  state === 'next' ? 'border-[#7A5AF8]' : 'border-transparent', (state === 'done' || state === 'cancelled') && 'opacity-60')}>
                <div className="w-[50px] font-bold tabular-nums text-text-primary">{l.startTime}</div>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-[15px] text-text-primary truncate">{studentName(l, students)}</div>
                  <div className="text-[13px] text-text-secondary truncate">{l.startTime}–{l.endTime} · {fmtHours(Number(l.hours))} soat</div>
                </div>
                <span className={cn('text-xs font-semibold px-2 py-[3px] rounded-full whitespace-nowrap', STATE_META[state].cls)}>{STATE_META[state].label}</span>
              </button>
            ))}
            {!loading && todayList.length === 0 && (
              <div className="bg-bg-card md:bg-transparent rounded-[14px] py-8 text-center text-sm text-text-muted">Bugun dars yo'q</div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};

export default InstructorDashboard;
