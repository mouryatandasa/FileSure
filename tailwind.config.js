/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Inter"', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      colors: {
        ink: {
          950: '#0b1220',
          900: '#101828',
          800: '#1d2939',
          700: '#344054',
          600: '#475467',
          500: '#667085',
          400: '#98a2b3',
          300: '#d0d5dd',
          200: '#e4e7ec',
          100: '#f2f4f7',
          50: '#f8fafc',
        },
        brand: {
          700: '#0f4c5c',
          600: '#115e73',
          500: '#16748f',
          100: '#e0f0f5',
          50: '#f0f8fa',
        },
      },
    },
  },
  plugins: [],
};
