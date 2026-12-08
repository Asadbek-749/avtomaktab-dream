/** @type {import('tailwindcss').Config} */
// CSS o'zgaruvchilari bilan ham `bg-success/10` kabi shaffoflik ishlashi uchun
const c = (v) => `color-mix(in srgb, var(${v}) calc(<alpha-value> * 100%), transparent)`;

export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        bg: {
          base: c('--bg-base'),
          card: c('--bg-card'),
          hover: c('--bg-hover'),
        },
        text: {
          primary: c('--text-primary'),
          secondary: c('--text-secondary'),
          muted: c('--text-muted'),
        },
        border: c('--border'),
        accent: {
          DEFAULT: c('--accent'),
          hover: c('--accent-hover'),
          bg: c('--accent-bg'),
        },
        brand: c('--brand'),
        gold: c('--gold'),
        success: c('--success'),
        danger: c('--danger'),
        warning: c('--warning'),
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Manrope', 'Inter', 'sans-serif'],
      },
      animation: {
        'fade-in': 'fadeIn 0.4s ease-out forwards',
        'slide-up': 'slideUp 0.5s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(20px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        }
      }
    },
  },
  plugins: [],
}
