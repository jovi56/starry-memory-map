/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        cosmos: {
          950: '#040814',
          900: '#070e23',
          850: '#0b1633',
          800: '#102046',
          700: '#1a3263',
        },
        starlight: {
          gold: '#fcd34d',
          amber: '#f59e0b',
          cyan: '#38bdf8',
          indigo: '#818cf8',
        },
      },
      boxShadow: {
        star: '0 0 24px rgba(56, 189, 248, 0.25)',
        gold: '0 0 28px rgba(252, 211, 77, 0.45)',
      },
    },
  },
  plugins: [],
};
