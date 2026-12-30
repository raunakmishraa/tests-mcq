import { notFound } from 'next/navigation';
import Client from './client';
import Landing,{PublicCourses} from '../components/landing';
import {publicCatalog} from '../../lib/course-db';
export const dynamic='force-dynamic';
import { nepalDay } from '../../lib/daily-practice';

export default async function Page({params}:{params:Promise<{path?:string[]}>}) {
  const path=(await params).path??[];
  if(!path.length) return <Landing initialDay={nepalDay()}/>;
  if(path[0]==='courses'){const catalog=await publicCatalog(),course=catalog.find(c=>c.id===path[1]);if(path.length>2||(path[1]&&!course))notFound();return <PublicCourses course={course} initial={catalog}/>;}
  if(!['app','admin','sign-in','sign-up','exam-pattern','pricing','faq','privacy','terms'].includes(path[0])) notFound();
  return <Client path={path}/>;
}
