import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { motion, AnimatePresence } from 'framer-motion';
import { IconAlertCircle, IconUsers, IconCalendarEvent, IconChartBar, IconInfoCircle } from '@tabler/icons-react';
import i18n from '../../i18n';
import { useAuthStore } from '../../store/authStore';
import { api } from '../../services/api';
import { cn } from '../../components/ui/Button';

type Lang = 'uz' | 'uz-cyrl';
const TXT = {
  uz: {
    sub: 'Haydovchilik maktabi boshqaruvi', title: 'Tizimga kirish', hello: "Xush kelibsiz! Ma'lumotlaringizni kiriting.",
    login: 'Login', pass: 'Parol', show: "Ko'r", hide: 'Yashir', forgot: 'Parolni unutdim', submit: 'Kirish', loading: 'Kirilmoqda…',
    forgotHint: "Parolni tiklash uchun filial administratoriga yoki bosh ofisga murojaat qiling.",
    errLogin: "Loginni kiriting", errPass: 'Parolni kiriting', errAuth: "Login yoki parol noto'g'ri", errNet: "Server bilan aloqa yo'q. Keyinroq urinib ko'ring.",
    f1: "O'quvchilar, guruhlar va to'lovlar bir joyda", f2: 'Dars jadvali va davomat', f3: 'Filiallar bo‘yicha hisobotlar',
  },
  'uz-cyrl': {
    sub: 'Ҳайдовчилик мактаби бошқаруви', title: 'Тизимга кириш', hello: 'Хуш келибсиз! Маълумотларингизни киритинг.',
    login: 'Логин', pass: 'Парол', show: 'Кўр', hide: 'Яшир', forgot: 'Паролни унутдим', submit: 'Кириш', loading: 'Кирилмоқда…',
    forgotHint: 'Паролни тиклаш учун филиал администраторига ёки бош офисга мурожаат қилинг.',
    errLogin: 'Логинни киритинг', errPass: 'Паролни киритинг', errAuth: 'Логин ёки парол нотўғри', errNet: 'Сервер билан алоқа йўқ. Кейинроқ уриниб кўринг.',
    f1: 'Ўқувчилар, гуруҳлар ва тўловлар бир жойда', f2: 'Дарс жадвали ва давомат', f3: 'Филиаллар бўйича ҳисоботлар',
  },
} as const;

const schema = z.object({ login: z.string().trim().min(1, 'login'), password: z.string().min(1, 'pass') });
type Form = z.infer<typeof schema>;

const Road = ({ className }: { className?: string }) => (
  <svg aria-hidden="true" viewBox="0 0 390 220" preserveAspectRatio="xMidYMax slice" className={className}>
    <path d="M-20 220 L150 40 L240 40 L410 220 Z" fill="#1E3A8A" />
    <path className="road-dash" d="M195 40 V220" stroke="#FDB022" strokeWidth="7" strokeDasharray="22 26" />
  </svg>
);

export const LoginPage = () => {
  const navigate = useNavigate();
  const login = useAuthStore(s => s.login);
  const [lang, setLang] = useState<Lang>(() => (i18n.language === 'uz-cyrl' ? 'uz-cyrl' : 'uz'));
  const [show, setShow] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [error, setError] = useState('');
  const t = TXT[lang];

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Form>({ resolver: zodResolver(schema) });

  const pickLang = (l: Lang) => { setLang(l); setError(''); i18n.changeLanguage(l); localStorage.setItem('lang', l); };

  const onSubmit = async (d: Form) => {
    setError('');
    try {
      const res = await api.login(d.login.trim(), d.password);
      if (res?.token) { login(res); navigate(`/${res.role}/dashboard`, { replace: true }); }
      else setError(t.errAuth);
    } catch (e: any) {
      setError(e?.response ? t.errAuth : t.errNet);
    }
  };

  const inputCls = (bad: boolean) => cn(
    'h-[52px] w-full rounded-xl border bg-bg-card px-3.5 text-base text-text-primary transition-colors focus:outline-none focus:ring-4',
    bad ? 'border-danger focus:ring-danger/15' : 'border-border focus:border-accent focus:ring-accent/15',
  );

  return (
    <div className="min-h-[100dvh] w-full flex flex-col md:flex-row bg-bg-card font-sans text-text-primary">
      {/* Brend paneli */}
      <header className="relative flex-none md:flex-1 md:max-w-[560px] bg-[#14286B] text-white overflow-hidden pb-12 md:pb-0 md:flex md:flex-col">
        <Road className="absolute inset-x-0 bottom-0 w-full h-[150px] md:h-[46%] opacity-90" />
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="relative px-6 pt-[calc(32px+env(safe-area-inset-top))] md:px-14 md:pt-14 flex flex-col gap-1.5">
          <motion.div initial={{ scale: 0.6, rotate: -12 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 16, delay: 0.1 }}
            className="w-[52px] h-[52px] rounded-[14px] bg-[#FDB022] text-[#14286B] flex items-center justify-center font-display font-extrabold text-[22px]">A</motion.div>
          <div className="font-display text-[28px] md:text-[40px] font-extrabold mt-2.5 leading-tight">Avtomaktab Dream</div>
          <div className="text-[15px] md:text-lg text-[#C7D2FE]">{t.sub}</div>
        </motion.div>
        <ul className="relative hidden md:flex flex-col gap-4 px-14 mt-12 stagger">
          {[[IconUsers, t.f1], [IconCalendarEvent, t.f2], [IconChartBar, t.f3]].map(([Icon, label], i) => {
            const I = Icon as typeof IconUsers;
            return (
              <li key={i} className="flex items-center gap-3 text-[15px] text-[#E0E7FF]">
                <span className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-[#FDB022]"><I size={20} /></span>
                {label as string}
              </li>
            );
          })}
        </ul>
      </header>

      {/* Forma */}
      <main className="relative flex-1 -mt-6 md:mt-0 rounded-t-[24px] md:rounded-none bg-bg-card flex md:items-center md:justify-center">
        <motion.form noValidate onSubmit={handleSubmit(onSubmit)}
          initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
          className="w-full md:max-w-[400px] px-5 pt-6 pb-[calc(32px+env(safe-area-inset-bottom))] md:p-0 flex flex-col gap-4">
          <div>
            <h1 className="font-display text-2xl md:text-[30px] font-extrabold tracking-tight">{t.title}</h1>
            <p className="hidden md:block text-[15px] text-text-secondary mt-1">{t.hello}</p>
          </div>

          <label className="flex flex-col gap-1.5 text-sm font-semibold text-text-secondary">
            {t.login}
            <input autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoFocus
              aria-invalid={!!errors.login} className={inputCls(!!errors.login)} {...register('login')} />
            {errors.login && <span className="text-[13px] font-medium text-danger fade">{t.errLogin}</span>}
          </label>

          <label className="flex flex-col gap-1.5 text-sm font-semibold text-text-secondary">
            {t.pass}
            <span className="relative flex">
              <input type={show ? 'text' : 'password'} autoComplete="current-password" aria-invalid={!!errors.password}
                className={cn(inputCls(!!errors.password), 'pr-[60px]')} {...register('password')} />
              <button type="button" onClick={() => setShow(s => !s)} aria-label={show ? t.hide : t.show} aria-pressed={show}
                className="absolute right-1 top-1 h-11 min-w-[52px] px-2 rounded-lg text-[13px] font-semibold text-text-secondary hover:bg-bg-hover">
                {show ? t.hide : t.show}
              </button>
            </span>
            {errors.password && <span className="text-[13px] font-medium text-danger fade">{t.errPass}</span>}
          </label>

          <div className="flex justify-end -my-1">
            <button type="button" onClick={() => setForgot(f => !f)} aria-expanded={forgot}
              className="min-h-[44px] text-sm font-semibold text-accent hover:underline">{t.forgot}</button>
          </div>
          <AnimatePresence initial={false}>
            {forgot && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                <div className="flex gap-2.5 p-3 rounded-xl bg-accent/5 border border-accent/15 text-sm text-text-secondary">
                  <IconInfoCircle size={18} className="text-accent flex-none mt-0.5" />{t.forgotHint}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {error && (
              <motion.div role="alert" initial={{ opacity: 0, x: 0 }} animate={{ opacity: 1, x: [0, -8, 8, -4, 4, 0] }} exit={{ opacity: 0 }} transition={{ duration: 0.4 }}
                className="flex gap-2.5 items-center p-3 rounded-xl bg-danger/10 text-danger text-sm font-medium">
                <IconAlertCircle size={18} className="flex-none" />{error}
              </motion.div>
            )}
          </AnimatePresence>

          <button type="submit" disabled={isSubmitting}
            className="press h-14 rounded-[14px] bg-accent hover:brightness-110 text-white text-[17px] font-bold flex items-center justify-center gap-2 disabled:opacity-70 transition">
            {isSubmitting && <span className="w-5 h-5 rounded-full border-2 border-white/40 border-t-white animate-spin" />}
            {isSubmitting ? t.loading : t.submit}
          </button>

          <div role="radiogroup" aria-label="Til" className="flex justify-center gap-1 mt-2">
            {([['uz', 'UZ'], ['uz-cyrl', 'ЎЗ']] as const).map(([k, label]) => (
              <button key={k} type="button" role="radio" aria-checked={lang === k} onClick={() => pickLang(k)}
                className={cn('h-10 min-w-[52px] rounded-[10px] text-sm font-semibold border transition-colors',
                  lang === k ? 'bg-text-primary text-bg-card border-text-primary' : 'bg-bg-card text-text-secondary border-border hover:bg-bg-hover')}>
                {label}
              </button>
            ))}
          </div>
        </motion.form>
      </main>
    </div>
  );
};

export default LoginPage;
