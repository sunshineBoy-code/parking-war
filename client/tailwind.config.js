/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{vue,js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        asphalt: {
          800: '#272c36',
          900: '#1b1f27',
        },
      },
    },
  },
  plugins: [],
};
