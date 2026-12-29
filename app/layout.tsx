import './globals.css';
import type {Metadata} from 'next';
export const metadata:Metadata={title:'Tests MCQ — CEE preparation',description:'Practice, review and prepare for Nepal’s CEE. A Miyo Holdings project.'};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}
