/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Fredoka"', '"PingFang SC"', '"Hiragino Sans GB"', '"Microsoft YaHei"', 'sans-serif'],
        sans: ['"Nunito"', '"PingFang SC"', '"Hiragino Sans GB"', '"Microsoft YaHei"', 'sans-serif'],
      },
      colors: {
        cream: '#FAF4EE',
        lavender: '#EFE7F5',
        candyPink: '#FF6B9D',
        candyPeach: '#FFB4A2',
        candyMint: '#72EFDD',
        candyGold: '#FFD166',
      },
      boxShadow: {
        glass: '0 8px 32px rgba(96, 68, 128, 0.14)',
        pill: '0 4px 16px rgba(96, 68, 128, 0.16)',
        pop: '0 10px 28px rgba(255, 107, 157, 0.32)',
      },
      keyframes: {
        floatSlow: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-6px)' },
        },
        popIn: {
          '0%': { transform: 'scale(0.82)', opacity: '0' },
          '70%': { transform: 'scale(1.04)', opacity: '1' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        wiggle: {
          '0%, 100%': { transform: 'rotate(-4deg)' },
          '50%': { transform: 'rotate(4deg)' },
        },
      },
      animation: {
        floatSlow: 'floatSlow 2.8s ease-in-out infinite',
        popIn: 'popIn 0.36s cubic-bezier(0.34, 1.56, 0.64, 1) forwards',
        shimmer: 'shimmer 2.4s linear infinite',
        wiggle: 'wiggle 0.25s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
