import { useEffect, useRef, useState } from 'react';
import { animate, useReducedMotion } from 'framer-motion';

interface CountUpProps {
  value: number;
  /** Raqamni matnga aylantirish (standart: 1 234 567) */
  format?: (n: number) => string;
  duration?: number;
  className?: string;
}

const defaultFormat = (n: number) => Math.round(n).toLocaleString();

/**
 * Raqam o'zgarganda eski qiymatdan yangisiga silliq sanab o'tadi.
 * "Harakatni kamaytirish" yoqilgan bo'lsa, darhol yakuniy qiymat ko'rsatiladi.
 */
export const CountUp = ({ value, format = defaultFormat, duration = 0.8, className }: CountUpProps) => {
  const reduce = useReducedMotion();
  const [display, setDisplay] = useState(reduce ? value : 0);
  const from = useRef(reduce ? value : 0);

  useEffect(() => {
    if (reduce) {
      setDisplay(value);
      from.current = value;
      return;
    }
    const controls = animate(from.current, value, {
      duration,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => setDisplay(v),
    });
    from.current = value;
    return () => controls.stop();
  }, [value, duration, reduce]);

  return <span className={className}>{format(display)}</span>;
};
