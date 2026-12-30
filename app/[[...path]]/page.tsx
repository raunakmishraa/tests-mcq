import { notFound } from 'next/navigation';
import Client from './client';
import Landing,{PublicCourses} from '../components/landing';
import {findCourse} from '../../lib/courses';
import { nepalDay } from '../../lib/daily-practice';

export default async function Page({params}:{params:Promise<{path?:string[]}>}) {
  const path=(await params).path??[];
  if(!path.length) return <Landing initialDay={nepalDay()}/>;
  if(path[0]==='courses'){if(path.length>2||(path[1]&&!findCourse(path[1])))notFound();return <PublicCourses courseId={path[1]}/>;}
  if(!['app','admin','sign-in','sign-up','exam-pattern','pricing','faq','privacy','terms'].includes(path[0])) notFound();
  return <Client path={path}/>;
}
