export const UZ_MONTHS = ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr'];

/** 18 300 000 → "18,3 mln", 450 000 → "450 ming" */
export const compact = (n: number) => {
  const sign = n < 0 ? '-' : '';
  const a = Math.abs(n);
  if (a >= 1_000_000) return `${sign}${(a / 1_000_000).toFixed(1).replace(/\.0$/, '').replace('.', ',')} mln`;
  if (a >= 1000) return `${sign}${Math.round(a / 1000)} ming`;
  return `${sign}${a}`;
};

/** 18300000 → "18 300 000" */
export const money = (n: number) => Math.round(n).toLocaleString('ru-RU').replace(/,/g, ' ');

export const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

export const monthTitle = (key: string) => {
  const [y, m] = key.split('-').map(Number);
  return `${UZ_MONTHS[m - 1]} ${y}`;
};
