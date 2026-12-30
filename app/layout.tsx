import '@fontsource-variable/manrope';
import './globals.css';
import './landing.css';
import './workspace.css';
import './courses.css';
import type {Metadata} from 'next';

const title='Tests MCQ | Exam preparation in Nepal';
const description='Explore exam preparation courses, chapterwise MCQs, timed tests and revision. CEE Group I demo preview is available first.';
export const metadata:Metadata={
  metadataBase:new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'),
  title,description,
  openGraph:{title,description,type:'website',siteName:'Tests MCQ',images:[{url:'/study-session.webp',alt:'Student working through entrance exam practice at home'}]},
  twitter:{card:'summary_large_image',title,description,images:['/study-session.webp']}
};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}
