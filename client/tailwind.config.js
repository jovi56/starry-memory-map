/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        cosmos: {
          950: 'rgb(var(--cosmos-950) / <alpha-value>)',
          900: 'rgb(var(--cosmos-900) / <alpha-value>)',
          850: 'rgb(var(--cosmos-850) / <alpha-value>)',
          800: 'rgb(var(--cosmos-800) / <alpha-value>)',
          700: 'rgb(var(--cosmos-700) / <alpha-value>)',
        },
        starlight: {
          gold: 'var(--cosmos-star-gold)',
          amber: 'var(--cosmos-accent-warm)',
          cyan: 'var(--cosmos-ice-blue)',
          indigo: 'var(--cosmos-accent-alt)',
        },
      },
      boxShadow: {
        star: 'var(--shadow-star)',
        gold: 'var(--shadow-gold)',
      },
    },
  },
  plugins: [],
};
