/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#0a0b0d',
        panel: '#111315',
        lime: '#b6f34a',
      },
    },
  },
  plugins: [],
}
