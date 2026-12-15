/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      // ฟอนต์ระบบของ Apple ก่อน (SF Pro บนอุปกรณ์ Apple) แล้วตามด้วย Inter + Prompt สำหรับภาษาไทยบนอุปกรณ์อื่น
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', '"SF Pro Text"', 'Inter', 'Prompt', '"Sukhumvit Set"', 'Thonburi', '"Helvetica Neue"', 'sans-serif'],
        display: ['-apple-system', 'BlinkMacSystemFont', '"SF Pro Display"', 'Inter', 'Prompt', '"Sukhumvit Set"', 'Thonburi', '"Helvetica Neue"', 'sans-serif'],
      },
      // พาเลตต์แบบ apple.com: ink = พื้น/เส้น/ตัวอักษร (950 อ่อนสุด → 100 เข้มสุด), gold = ฟ้าแบรนด์ (ชื่อเดิมคงไว้ให้คอมโพเนนต์เก่าใช้ต่อได้)
      colors: {
        ink: { 950: '#ffffff', 900: '#ffffff', 850: '#fbfbfd', 800: '#f5f5f7', 700: '#e8e8ed', 600: '#d2d2d7', 500: '#86868b', 400: '#6e6e73', 300: '#515154', 200: '#424245', 100: '#1d1d1f' },
        gold: { 200: '#004f9e', 300: '#0066cc', 400: '#0071e3', 500: '#0071e3', 600: '#0077ed' },
        iris: { 200: '#7a3a9e', 300: '#8944ab', 400: '#bf5af2', 500: '#af52de', 600: '#9b3fc8' },
        apple: { blue: '#0071e3', link: '#0066cc', gray: '#f5f5f7', line: '#d2d2d7', text: '#1d1d1f', sub: '#6e6e73', nav: '#161617' },
      },
      fontSize: {
        hero: ['56px', { lineHeight: '1.16', letterSpacing: '-0.01em' }],
        h1: ['48px', { lineHeight: '1.17', letterSpacing: '-0.01em' }],
        h2: ['32px', { lineHeight: '1.22', letterSpacing: '-0.005em' }],
        lead: ['21px', { lineHeight: '1.38' }],
      },
      borderRadius: { tile: '22px', card: '28px' },
      boxShadow: {
        glow: '0 0 0 4px rgba(0,113,227,.2)',
        card: '0 1px 2px rgba(0,0,0,.04)',
        pop: '3px 5px 30px rgba(0,0,0,.22)',
        lift: '0 8px 40px rgba(0,0,0,.12)',
      },
      maxWidth: { page: '980px', wide: '1200px' },
    },
  },
  plugins: [],
}
