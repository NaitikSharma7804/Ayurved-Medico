/**
 * PAMCH Ayurvedic Design Tokens
 * Calm, trustworthy visual language: deep forest green, warm cream, restrained saffron.
 */
export const colors = {
  forest: {
    950: '#0D261C',
    900: '#174030', // Primary brand green
    800: '#1F513D',
    700: '#2F634D', // Secondary neem/sage green
    600: '#3D7A60',
    100: '#DCE9E2',
    50: '#EFF5F1',
  },
  cream: {
    50: '#FDFBF7',
    100: '#FAF6EE', // Primary warm parchment background
    200: '#F3ECE0', // Elevated warm card surface
    300: '#E5DAC6', // Soft warm border
  },
  saffron: {
    700: '#9A5A17',
    600: '#B26B1F',
    500: '#C87A28', // Restrained saffron accent
    100: '#F8EBDA',
  },
  ink: {
    900: '#1E2521',
    700: '#3F4B44',
    500: '#647069',
    300: '#A6B0AA',
  },
  semantic: {
    success: '#246B45',
    warning: '#B26B1F',
    danger: '#A62C2B',
    dangerBg: '#FCECEC',
    info: '#235B73',
  },
} as const;

export const typography = {
  fontSans: 'Inter, "Noto Sans Devanagari", system-ui, sans-serif',
  fontSerif: 'Lora, Georgia, serif',
  fontHindi: '"Noto Sans Devanagari", Inter, sans-serif',
} as const;

export const radii = {
  sm: '0.375rem',
  md: '0.625rem',
  lg: '1rem',
  pill: '9999px',
} as const;

export const spacing = {
  containerMax: '1280px',
} as const;
