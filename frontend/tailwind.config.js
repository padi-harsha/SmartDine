/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ivory: {
          DEFAULT: '#F8F5ED',
          50: '#FCFBF7',
          100: '#F8F5ED',
          200: '#EFE8D8',
          300: '#E2D6BE',
        },
        ink: {
          DEFAULT: '#242319',
          muted: '#575443',
          subtle: '#6B6652',
        },
        sage: {
          DEFAULT: '#87A96B',
          dark: '#4F6F38',
          light: '#DCE7D2',
        },
        earth: {
          DEFAULT: '#5A3E2B',
          dark: '#3F2A1D',
          light: '#8B6850',
        },
        amber: {
          gold: '#D5851F',
          dark: '#8F5410',
          light: '#F6E5CC',
        },
      },
      fontFamily: {
        serif: ['"Playfair Display"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        editorial: '0 10px 30px -12px rgba(36, 35, 25, 0.14)',
        card: '0 4px 20px -6px rgba(90, 62, 43, 0.12)',
      },
      backgroundImage: {
        'linen-grain':
          'radial-gradient(rgba(90, 62, 43, 0.04) 1px, transparent 0), radial-gradient(rgba(135, 169, 107, 0.04) 1px, transparent 0)',
      },
    },
  },
  plugins: [],
};
