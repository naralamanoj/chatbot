/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        chatgpt: {
          sidebar: '#171717',
          bg: '#212121',
          input: '#2f2f2f',
          text: '#ececec',
          userBubble: '#2f2f2f',
          aiBubble: '#212121',
        },
        manoj: {
          darkBg: '#0b0b0f',
          darkCard: '#131317',
          darkBorder: '#232329',
          lightBg: '#f9fafb',
          lightCard: '#ffffff',
          lightBorder: '#e5e7eb',
          accent: '#10b981', // emerald-500
          accentHover: '#059669', // emerald-600
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'bounce-slow': 'bounce 1.4s infinite',
      }
    },
  },
  plugins: [],
}
