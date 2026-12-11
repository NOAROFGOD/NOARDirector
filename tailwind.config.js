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
        ink: { 950: '#17191c', 900: '#1f2125', 850: '#25282c', 800: '#2b2e33', 700: '#383c43', 600: '#474c54', 500: '#5d636c', 400: '#8a9099', 300: '#a9aeb6', 200: '#c3c7ce', 100: '#d9dce1' },
        gold: { 300: '#ff8a5c', 400: '#ff5a1f', 500: '#f04a0f', 600: '#cc3d09' },
        iris: { 300: '#d9dce1', 400: '#c3c7ce', 500: '#8a9099', 600: '#5d636c' },
      },
      boxShadow: {
        glow: '0 0 0 1px rgba(255,90,31,.25), 0 8px 40px -8px rgba(255,90,31,.25)',
        card: '0 1px 0 0 rgba(255,255,255,.04) inset, 0 12px 32px -16px rgba(0,0,0,.8)',
      },
    },
  },
  plugins: [],
}
