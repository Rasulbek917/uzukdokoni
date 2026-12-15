import { Cormorant_Garamond, Manrope, Marck_Script } from 'next/font/google';

const cormorant = Cormorant_Garamond({ subsets: ['latin', 'latin-ext', 'cyrillic'], weight: ['400', '500', '600'], variable: '--font-cormorant', display: 'swap' });
const manrope = Manrope({ subsets: ['latin', 'latin-ext', 'cyrillic'], variable: '--font-manrope', display: 'swap' });
// Faqat gravyura uchun: konstruktorda kerak bo'lganda yuklanadi
const marck = Marck_Script({ subsets: ['latin', 'cyrillic'], weight: '400', variable: '--font-marck', display: 'swap', preload: false });

export const fontVariables = `${cormorant.variable} ${manrope.variable} ${marck.variable}`;
