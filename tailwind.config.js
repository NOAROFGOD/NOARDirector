/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Prompt', 'Inter', 'system-ui', 'sans-serif'],
        display: ['Kanit', 'Prompt', 'sans-serif'],
      },
      colors: {
        ink: { 950: '#1a0e16', 900: '#241320', 850: '#2d1928', 800: '#371f31', 700: '#4b2c42', 600: '#623a57', 500: '#82526f', 400: '#bb93aa', 300: '#d6b5c7', 200: '#ebd3e0', 100: '#f9e8f1' },
        gold: { 300: '#ff9ac6', 400: '#f2619f', 500: '#dc3a85', 600: '#b52a6b' },
        iris: { 300: '#fbe3ef', 400: '#f2c8de', 500: '#d79bbb', 600: '#a8698b' },
      },
      boxShadow: {
        glow: '0 0 0 1px rgba(242,97,159,.3), 0 8px 40px -8px rgba(242,97,159,.35)',
        card: '0 1px 0 0 rgba(255,255,255,.04) inset, 0 12px 32px -16px rgba(26,14,22,.85)',
      },
    },
  },
  plugins: [],
}
