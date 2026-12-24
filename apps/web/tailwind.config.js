/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        forest: {
          950: '#0D261C',
          900: '#174030',
          800: '#1F513D',
          700: '#2F634D',
          600: '#3D7A60',
          100: '#DCE9E2',
          50: '#EFF5F1',
        },
        cream: {
          50: '#FDFBF7',
          100: '#FAF6EE',
          200: '#F3ECE0',
          300: '#E5DAC6',
        },
        saffron: {
          700: '#9A5A17',
          600: '#B26B1F',
          500: '#C87A28',
          100: '#F8EBDA',
        },
        ink: {
          900: '#1E2521',
          700: '#3F4B44',
          500: '#647069',
        },
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'var(--font-devanagari)', 'system-ui', 'sans-serif'],
        serif: ['var(--font-lora)', 'Georgia', 'serif'],
      },
    },
  },
  plugins: [],
};
