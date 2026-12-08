// Tema TAS: fondo blanco, tarjetas blancas con borde sutil, sin texturas, acción en rojo TAS.
// Color de marca confirmado por Daniel: rojo TAS #C33E34 (texto blanco sobre él = contraste 5.17:1, cumple AA).
// Para cambiar la marca basta con editar estas constantes.
const BRAND = '#C33E34';        // acción, foco, enlaces
const BRAND_HOVER = '#A5332B';  // hover, un poco más oscuro (blanco sobre él = 6.76:1)
const BRAND_LIGHT = '#F0877F';  // versión clara para texto/acentos sobre fondo oscuro
const BRAND_TINT = '#FBEDEC';   // fondo muy suave de la marca
const INK = '#0F1115';          // texto casi negro
const tailwindColors = require('tailwindcss/colors');

module.exports = {
  colors: {
    main: {
      light: '#ffffff',
      dark: '#0f1115',
    },
    card: {
      light: '#ffffff',
      dark: '#17181c',
    },
    surface: {
      light: '#f5f5f6',
      dark: '#1f2025',
    },
    action: {
      light: BRAND,
      dark: BRAND,
    },
    actionHover: {
      light: BRAND_HOVER,
      dark: BRAND_HOVER,
    },
    textPrimary: {
      light: INK,
      dark: '#f5f5f5',
    },
    textSecondary: {
      light: '#3f3f46',
      dark: '#d4d4d8',
    },
    textMuted: {
      light: '#52525b',
      dark: '#a1a1aa',
    },
    textMutedSubtle: {
      light: '#71717a',
      dark: '#a1a1aa',
    },
    border: {
      light: '#e4e4e7',
      dark: '#2f2f33',
    },
    borderSubtle: {
      light: '#eeeef0',
      dark: '#26272b',
    },
    success: {
      light: tailwindColors.emerald[600],
      dark: tailwindColors.emerald[500],
    },
    successHover: {
      light: tailwindColors.emerald[700],
      dark: tailwindColors.emerald[600],
    },
    successBg: {
      light: tailwindColors.emerald[50],
      dark: 'rgba(6, 78, 59, 0.3)',
    },
    successText: {
      light: tailwindColors.emerald[500],
      dark: tailwindColors.emerald[400],
    },
    successBorder: {
      light: tailwindColors.emerald[200],
      dark: tailwindColors.emerald[800],
    },
    error: {
      light: tailwindColors.rose[600],
      dark: tailwindColors.rose[500],
    },
    errorHover: {
      light: tailwindColors.rose[700],
      dark: tailwindColors.rose[600],
    },
    errorBg: {
      light: tailwindColors.rose[50],
      dark: 'rgba(136, 19, 55, 0.3)',
    },
    errorText: {
      light: tailwindColors.rose[500],
      dark: tailwindColors.rose[400],
    },
    errorBorder: {
      light: tailwindColors.rose[200],
      dark: tailwindColors.rose[800],
    },
    info: {
      light: tailwindColors.blue[600],
      dark: tailwindColors.blue[500],
    },
    infoHover: {
      light: tailwindColors.blue[700],
      dark: tailwindColors.blue[600],
    },
    infoBg: {
      light: tailwindColors.blue[50],
      dark: 'rgba(30, 58, 138, 0.3)',
    },
    infoText: {
      light: tailwindColors.blue[500],
      dark: tailwindColors.blue[400],
    },
    infoBorder: {
      light: tailwindColors.blue[200],
      dark: tailwindColors.blue[800],
    },
    link: {
      light: BRAND,
      dark: BRAND_LIGHT,
    },
    linkBg: {
      light: 'transparent',
      dark: 'transparent',
    },
    linkBorder: {
      light: '#e4e4e7',
      dark: '#2f2f33',
    },
    linkHover: {
      light: BRAND_TINT,
      dark: '#26272b',
    },
    inputBg: {
      light: '#ffffff',
      dark: '#111114',
    },
    inputBorder: {
      light: '#d4d4d8',
      dark: '#2f2f33',
    },
    inputText: {
      light: INK,
      dark: '#f5f5f5',
    },
    focusRing: {
      light: 'rgba(195, 62, 52, 0.30)',
      dark: 'rgba(240, 135, 127, 0.35)',
    },
    overlay: {
      light: 'rgba(0,0,0,0.55)',
      dark: 'rgba(0,0,0,0.75)',
    },
    confirm: {
      light: BRAND,
      dark: BRAND,
    },
    confirmHover: {
      light: BRAND_HOVER,
      dark: BRAND_HOVER,
    },
    confirmText: {
      light: '#ffffff',
      dark: '#ffffff',
    },
    confirmBg: {
      light: BRAND_TINT,
      dark: '#111114',
    },
    confirmBorder: {
      light: BRAND,
      dark: '#2f2f33',
    },
  },
  borderRadius: {
    card: '40px',
    container: '25px',
    page: '1.5rem',
    button: '9999px',
    input: '0.75rem',
    badge: '6px',
    full: '9999px',
  },
  borderWidth: {
    default: '1px',
    thick: '2px',
    avatar: '6px',
    device: '8px',
  },
  textures: {
    main: { light: '', dark: '', size: '0', blendLight: 'normal', blendDark: 'normal', opacityLight: 0, opacityDark: 0 },
    surface: { light: '', dark: '' },
    card: { light: '', dark: '' },
  },
};

