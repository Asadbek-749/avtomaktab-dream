import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react';
import { useBranchStore } from '../../store/branchStore';
import { usePaymentStore } from '../../store/paymentStore';
import { useStudentStore } from '../../store/studentStore';
import { CountUp } from '../../components/ui/CountUp';
import { cn } from '../../components/ui/Button';
import { compact, money, UZ_MONTHS } from '../../utils/format';

const ease = [0.16, 1, 0.3, 1] as const;

export const AnalyticsPage = () => {
  const { branches, fetchBranches } = useBranchStore();
  const { payments, fetchPayments } = usePaymentStore();
  const { students, fetchStudents } = useStudentStore();
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState(thisYear);

  useEffect(() => { fetchBranches(); fetchPayments(); fetchStudents(); }, [fetchBranches, fetchPayments, fetchStudents]);

  const inYear = (iso: string) => new Date(iso).getFullYear() === year;
  const yPayments = useMemo(() => payments.filter(p => inYear(p.date)), [payments, year]); // eslint-disable-line react-hooks/exhaustive-deps
  const yStudents = useMemo(() => students.filter(s => inYear(s.createdAt)), [students, year]); // eslint-disable-line react-hooks/exhaustive-deps

  const monthly = UZ_MONTHS.map((m, i) => ({
    label: ['Yan','Fev','Mar','Apr','May','Iyn','Iyl','Avg','Sen','Okt','Noy','Dek'][i],
    full: m,
    income: yPayments.filter(p => new Date(p.date).getMonth() === i).reduce((s, p) => s + (Number(p.amount) || 0), 0),
    enrolled: yStudents.filter(s => new Date(s.createdAt).getMonth() === i).length,
  }));
  const byBranch = branches
    .filter(b => !b.isDeleted)
    .map(b => ({
      id: b.id,
      name: b.name,
      income: yPayments.filter(p => p.branchId === b.id).reduce((s, p) => s + (Number(p.amount) || 0), 0),
      enrolled: yStudents.filter(s => s.branchId === b.id).length,
    }))
    .sort((a, b) => b.income - a.income);

  const totalIncome = monthly.reduce((s, m) => s + m.income, 0);
  const totalEnrolled = monthly.reduce((s, m) => s + m.enrolled, 0);
  const activeMonths = year === thisYear ? new Date().getMonth() + 1 : 12;
  const best = monthly.reduce((a, m) => (m.income > a.income ? m : a), monthly[0]);
  const maxBranch = Math.max(1, ...byBranch.map(b => b.income));

  const kpis = [
    { label: `${year} tushumi`, value: totalIncome, fmt: compact, tone: 'text-success' },
    { label: "O'rtacha oylik", value: Math.round(totalIncome / activeMonths), fmt: compact, tone: '' },
    { label: "Yangi o'quvchilar", value: totalEnrolled, fmt: undefined, tone: '' },
    { label: 'Eng yaxshi oy', value: 0, text: best.income ? best.full : '—', tone: 'text-accent' },
  ];

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <div className="flex justify-between items-start md:items-end gap-3 rise">
        <div className="min-w-0">
          <h1 className="font-display text-[26px] md:text-[28px] font-extrabold text-text-primary tracking-tight leading-tight">Analitika</h1>
          <p className="text-sm md:text-[15px] text-text-secondary mt-0.5 md:mt-1">Tushum va qabullar dinamikasi · barcha filiallar</p>
        </div>
        <div className="flex items-center bg-bg-card border border-border rounded-[10px] p-[3px]" role="group" aria-label="Yil">
          <button aria-label="Oldingi yil" onClick={() => setYear(y => y - 1)} className="press w-9 h-9 md:w-8 md:h-8 rounded-[7px] flex items-center justify-center text-text-secondary hover:bg-bg-hover"><IconChevronLeft size={18} /></button>
          <span className="px-2 font-semibold text-sm tabular-nums text-text-primary">{year}</span>
          <button aria-label="Keyingi yil" disabled={year >= thisYear} onClick={() => setYear(y => y + 1)} className="press w-9 h-9 md:w-8 md:h-8 rounded-[7px] flex items-center justify-center text-text-secondary hover:bg-bg-hover disabled:opacity-30"><IconChevronRight size={18} /></button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 md:gap-4 stagger" key={year}>
        {kpis.map(k => (
          <div key={k.label} className="lift bg-bg-card md:border md:border-border rounded-2xl p-3.5 md:p-5">
            <div className="text-[13px] text-text-secondary truncate">{k.label}</div>
            <div className={cn('font-display text-[22px] md:text-[26px] font-extrabold mt-1 tabular-nums text-text-primary truncate', k.tone)}>
              {k.text ?? <CountUp value={k.value} format={k.fmt} />}
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[3fr_2fr] gap-4 md:gap-5">
        <Panel title="Oylik tushum" sub={`${money(totalIncome)} so'm`}>
          <Bars data={monthly.map(m => ({ label: m.label, value: m.income, title: `${m.full}: ${money(m.income)} so'm` }))} color="bg-accent" k={`i${year}`} fmt={compact} />
        </Panel>
        <Panel title="Filiallar bo'yicha tushum" sub={`${byBranch.length} ta filial`}>
          <div className="flex flex-col gap-3.5 stagger" key={year}>
            {byBranch.map((b, i) => (
              <div key={b.id} className="flex flex-col gap-1.5">
                <div className="flex justify-between gap-2 text-sm">
                  <span className="font-semibold text-text-primary truncate">{b.name}</span>
                  <span className="tabular-nums font-semibold text-text-primary whitespace-nowrap">{compact(b.income)}</span>
                </div>
                <div className="h-2.5 rounded-full bg-bg-hover overflow-hidden">
                  <motion.div className={cn('h-full rounded-full', i === 0 ? 'bg-accent' : 'bg-accent/60')}
                    initial={{ width: 0 }} animate={{ width: `${(b.income / maxBranch) * 100}%` }} transition={{ duration: 0.8, ease, delay: 0.1 + i * 0.06 }} />
                </div>
                <div className="text-xs text-text-secondary">{b.enrolled} ta yangi o'quvchi</div>
              </div>
            ))}
            {byBranch.length === 0 && <div className="py-10 text-center text-text-muted">Ma'lumot yo'q</div>}
          </div>
        </Panel>
      </div>

      <Panel title="Oylik qabullar" sub={`${totalEnrolled} ta o'quvchi`}>
        <Bars data={monthly.map(m => ({ label: m.label, value: m.enrolled, title: `${m.full}: ${m.enrolled} ta` }))} color="bg-gold" k={`e${year}`} fmt={n => String(n)} />
      </Panel>
    </div>
  );
};

const Panel = ({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) => (
  <section className="bg-bg-card md:border md:border-border rounded-[18px] md:rounded-2xl p-4 md:p-5 flex flex-col gap-4 rise">
    <div className="flex justify-between items-baseline gap-2">
      <h2 className="font-display text-base md:text-[17px] font-bold text-text-primary">{title}</h2>
      {sub && <span className="text-[13px] text-text-secondary tabular-nums">{sub}</span>}
    </div>
    {children}
  </section>
);

const Bars = ({ data, color, k, fmt }: { data: { label: string; value: number; title: string }[]; color: string; k: string; fmt: (n: number) => string }) => {
  const max = Math.max(1, ...data.map(d => d.value));
  const [hover, setHover] = useState<number | null>(null);
  return (
    <div className="overflow-x-auto -mx-4 px-4 md:mx-0 md:px-0 no-scrollbar">
      <div className="flex items-end gap-1.5 md:gap-2 h-[200px] min-w-[300px] pt-6" key={k}>
        {data.map((d, i) => (
          <div key={i} className="flex-1 h-full flex flex-col justify-end items-center gap-1.5 relative"
            onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} title={d.title}>
            {hover === i && d.value > 0 && (
              <span className="absolute -top-1 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-md bg-text-primary text-bg-card text-[11px] font-semibold whitespace-nowrap z-10 fade">{fmt(d.value)}</span>
            )}
            <div className="w-full flex-1 flex items-end">
              <motion.div className={cn('w-full rounded-t-md', d.value ? color : 'bg-bg-hover', hover === i && 'brightness-110')}
                initial={{ height: 0 }} animate={{ height: d.value ? `${Math.max(4, (d.value / max) * 100)}%` : '4px' }}
                transition={{ duration: 0.7, ease, delay: i * 0.035 }} />
            </div>
            <span className="text-[11px] text-text-secondary">{d.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export default AnalyticsPage;
