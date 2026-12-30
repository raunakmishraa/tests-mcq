'use client';
import Link from 'next/link';
import {useState} from 'react';
import {ArrowUpRight,ArrowRight,Heartbeat,Atom,Briefcase,Buildings,Certificate,GraduationCap,Scales,MagnifyingGlass,BookOpenText} from '@phosphor-icons/react';
import {courses,categories,type Course,type Category} from '../../lib/courses';
const categoryIcons={Medical:Heartbeat,Engineering:Atom,Management:Briefcase,'Public service':Buildings,Licensing:Certificate,'School & scholarship':GraduationCap,Law:Scales};
export function CourseCard({course,workspace=false}:{course:Course;workspace?:boolean}){
 const Icon=categoryIcons[course.category],available=course.status==='available';
 return <Link href={workspace&&available?'/app/courses/'+course.id:'/courses/'+course.id} className={'course-card '+(available?'course-card-active':'')} aria-label={course.name+(available?', available demo preview':', coming soon')}>
  <div className="course-card-top"><span className="course-icon"><Icon size={26}/></span><span className={'course-status '+(available?'available':'upcoming')}>{available?'Available · Preview':'Coming soon'}</span></div>
  <div><p className="caption-3 course-category">{course.category}</p><h3>{course.name}</h3><p className="course-description">{course.description}</p></div>
  <div className="course-card-foot"><span>{available?'Explore course':'View course'}</span>{available?<ArrowRight size={18}/>:<ArrowUpRight size={18}/>}</div>
 </Link>
}
export function CourseGrid({workspace=false,featured=false}:{workspace?:boolean;featured?:boolean}){
 const [query,setQuery]=useState(''),[category,setCategory]=useState<Category|'All'>('All');
 const list=featured?courses.slice(0,6):courses.filter(c=>(category==='All'||c.category===category)&&[c.name,c.shortName,c.category,c.description].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
 return <div className="course-catalog">
  {!featured&&<div className="course-filters"><label className="course-search"><MagnifyingGlass size={20}/><input placeholder="Search courses…" aria-label="Search courses" value={query} onChange={e=>setQuery(e.target.value)}/></label><label className="course-select"><span className="sr-only">Filter by category</span><select value={category} onChange={e=>setCategory(e.target.value as Category|'All')}><option value="All">All categories</option>{categories.map(c=><option key={c}>{c}</option>)}</select></label></div>}
  <div className="course-grid">{list.map(c=><CourseCard key={c.id} course={c} workspace={workspace}/>)}</div>
  {!list.length&&<div className="course-empty"><BookOpenText size={30}/><p>No courses match your search.</p><button className="btn secondary" onClick={()=>{setQuery('');setCategory('All')}}>Clear filters</button></div>}
 </div>
}
