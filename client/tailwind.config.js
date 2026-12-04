/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#040d17',
          900: '#071625',
          800: '#0b1b2b',
          700: '#12283d',
          600: '#1b3a56',
          500: '#285071',
        },
        gold: {
          50: '#fff9ec',
          100: '#fdf0cf',
          200: '#f9df9c',
          300: '#f2c75c',
          400: '#e9ad36',
          500: '#d99a22',
          600: '#b87a17',
          700: '#915c15',
          800: '#784c19',
          900: '#654018',
        },
        orange: {
          400: '#f39c4a',
          500: '#e9812b',
          600: '#cf6a1b',
        },
        cream: {
          50: '#fffdf8',
          100: '#fbf6ec',
          200: '#f5ead6',
          300: '#ecdbbb',
          400: '#dfc397',
        },
      },
      fontFamily: {
        display: ['Cinzel', 'Georgia', 'serif'],
        body: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        arabic: ['"Noto Naskh Arabic"', 'serif'],
      },
      opacity: {
        8: '0.08',
        12: '0.12',
      },
      boxShadow: {
        gold: '0 10px 40px -12px rgba(217, 154, 34, 0.45)',
        card: '0 18px 45px -24px rgba(7, 22, 37, 0.35)',
      },
      backgroundImage: {
        'arabian-pattern': "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='80' height='80' viewBox='0 0 80 80'%3E%3Cg fill='none' stroke='%23d99a22' stroke-opacity='0.18' stroke-width='1'%3E%3Cpath d='M40 4 76 40 40 76 4 40Z'/%3E%3Cpath d='M40 16 64 40 40 64 16 40Z'/%3E%3Cpath d='M40 4v72M4 40h72'/%3E%3Ccircle cx='40' cy='40' r='6'/%3E%3C/g%3E%3C/svg%3E\")",
      },
      keyframes: {
        'fade-in': { from: { opacity: '0', transform: 'translateY(8px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
        'slide-down': { from: { opacity: '0', transform: 'translateY(-10px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
      },
      animation: {
        'fade-in': 'fade-in 0.4s ease-out both',
        'slide-down': 'slide-down 0.25s ease-out both',
      },
    },
  },
  plugins: [],
};
