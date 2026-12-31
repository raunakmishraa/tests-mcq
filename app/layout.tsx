import { Geist, Geist_Mono, Noto_Sans_Devanagari } from 'next/font/google';
import './globals.css';
import './landing.css';
import './workspace.css';
import './courses.css';
import './appearance.css';
import type { Metadata } from 'next';

const geist = Geist({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-geist',
});

const geistMono = Geist_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-geist-mono',
});

const notoDevanagari = Noto_Sans_Devanagari({
  subsets: ['devanagari'],
  weight: ['400', '500', '600'],
  variable: '--font-devanagari',
});

const LOGO_URL = '/assets/aistudio/____Nepal___Orange_Logo___6_Editable_Layers_8f4534a7.png';
const title = 'ठीक Nepal | Entrance, License and Public Service MCQ Preparation';
const description =
  'Crack entrance, licensing, CTEVT diploma, and public service exams in Nepal with structured syllabi, chapter wise MCQs, negative marking drills, and mistake review.';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'),
  title,
  description,
  icons: {
    icon: LOGO_URL,
    apple: LOGO_URL,
  },
  openGraph: {
    title,
    description,
    type: 'website',
    siteName: 'ठीक Nepal',
    images: [{ url: '/study-session.webp', alt: 'Student working through entrance exam practice at home' }],
  },
  twitter: {
    card: 'summary_large_image',
    title,
    description,
    images: ['/study-session.webp'],
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${geist.variable} ${geistMono.variable} ${notoDevanagari.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: "(function(){try{var m=localStorage.getItem('thik-nepal-appearance');if(m!=='light'&&m!=='dark')m='system';document.documentElement.dataset.appearance=m;document.documentElement.dataset.theme=(m==='dark'||(m==='system'&&matchMedia('(prefers-color-scheme: dark)').matches))?'dark':'light';}catch(e){}})();" }}/>
      </head>
      <body>{children}</body>
    </html>
  );
}
