import { notFound } from 'next/navigation';
import Client from './client';
import Landing from '../components/landing';
import { nepalDay } from '../../lib/daily-practice';

export default async function Page({params}:{params:Promise<{path?:string[]}>}) {
  const path=(await params).path??[];
  if(!path.length) return <Landing initialDay={nepalDay()}/>;
  if(!['app','admin','sign-in','sign-up','exam-pattern','pricing','faq','privacy','terms'].includes(path[0])) notFound();
  return <Client path={path}/>;
}
