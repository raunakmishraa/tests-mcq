import '@fontsource-variable/manrope';
import './globals.css';
import './landing.css';
import './workspace.css';
import type {Metadata} from 'next';

const title='Tests MCQ | Practice for Nepal’s CEE';
const description='Daily demo MCQs, chapter practice, timed exams and answer review for Nepal’s Medical Education Common Entrance Examination, Group I.';
export const metadata:Metadata={
  metadataBase:new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'),
  title,description,
  openGraph:{title,description,type:'website',siteName:'Tests MCQ',images:[{url:'/study-session.webp',alt:'Student working through entrance exam practice at home'}]},
  twitter:{card:'summary_large_image',title,description,images:['/study-session.webp']}
};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}
