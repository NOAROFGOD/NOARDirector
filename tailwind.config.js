/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'Prompt', 'system-ui', 'sans-serif'],
        display: ['Inter', 'Prompt', 'sans-serif'],
      },
      // ธีม SaaS สว่าง: ink = พื้น/เส้น/ตัวอักษร (950 อ่อนสุด → 100 เข้มสุด), gold = สีแบรนด์ (อินดิโก)
      colors: {
        ink: { 950: '#ffffff', 900: '#fcfcfd', 850: '#f9fafc', 800: '#f1f3f8', 700: '#e6e8ef', 600: '#d5d9e3', 500: '#8b93a7', 400: '#667085', 300: '#475467', 200: '#344054', 100: '#101828' },
        gold: { 200: '#3730a3', 300: '#4338ca', 400: '#6366f1', 500: '#4f46e5', 600: '#4338ca' },
        iris: { 200: '#6d28d9', 300: '#6d28d9', 400: '#a78bfa', 500: '#8b5cf6', 600: '#7c3aed' },
      },
      boxShadow: {
        glow: '0 0 0 3px rgba(99,102,241,.18)',
        card: '0 1px 2px rgba(16,24,40,.05), 0 1px 3px rgba(16,24,40,.06)',
        pop: '0 20px 48px -16px rgba(16,24,40,.22)',
      },
    },
  },
  plugins: [],
}
