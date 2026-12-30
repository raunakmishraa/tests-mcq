'use client';
import Link from 'next/link';
import {useState,useEffect,useRef} from 'react';
import {ArrowUpRight,ArrowRight,Heartbeat,Atom,Briefcase,Buildings,Certificate,GraduationCap,Scales,MagnifyingGlass,BookOpenText,CaretDown,GraduationCap as CourseIcon} from '@phosphor-icons/react';
import {courses,type Course} from '../../lib/courses';
const categoryIcons={Medical:Heartbeat,Engineering:Atom,Management:Briefcase,'Public service':Buildings,Licensing:Certificate,'School & scholarship':GraduationCap,Law:Scales};
export function CourseCard({course,workspace=false}:{course:Course;workspace?:boolean}){
 const Icon=categoryIcons[course.category as keyof typeof categoryIcons]??BookOpenText,available=course.status==='available';
 return <Link href={workspace&&available?'/app/courses/'+course.id:'/courses/'+course.id} className={'course-card '+(available?'course-card-active':'')} aria-label={course.name+(available?', available demo preview':', coming soon')}>
  <div className="course-card-top"><span className="course-icon"><Icon size={26}/></span><span className={'course-status '+(available?'available':'upcoming')}>{available?'Available · Preview':'Coming soon'}</span></div>
  <div><p className="caption-3 course-category">{course.category}</p><h3>{course.name}</h3><p className="course-description">{course.description}</p></div>
  <div className="course-card-foot"><span>{available?'Explore course':'View course'}</span>{available?<ArrowRight size={18}/>:<ArrowUpRight size={18}/>}</div>
 </Link>
}
export function usePublicCourses(initial:readonly Course[]=courses){const [catalog,setCatalog]=useState(initial);useEffect(()=>{let active=true;fetch('/api/v1/courses',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(v=>{if(active&&v?.courses)setCatalog(v.courses)}).catch(()=>{});return()=>{active=false}},[]);return catalog;}
export function CourseDropdown({catalog,workspace=false,admin=false,onNavigate}:{catalog:readonly Course[];workspace?:boolean;admin?:boolean;onNavigate?:()=>void}){
 const [open,setOpen]=useState(false),root=useRef<HTMLDivElement>(null),button=useRef<HTMLButtonElement>(null);
 useEffect(()=>{if(!open)return;const close=(e:MouseEvent)=>{if(!root.current?.contains(e.target as Node))setOpen(false)};const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){setOpen(false);button.current?.focus()}};document.addEventListener('click',close);document.addEventListener('keydown',key);return()=>{document.removeEventListener('click',close);document.removeEventListener('keydown',key)}},[open]);
 const base=admin?'/admin/courses':workspace?'/app/courses':'/courses';const close=()=>{setOpen(false);onNavigate?.()};
 return <div ref={root} className={'course-dropdown '+(workspace?'workspace-dropdown':'')}><div className="course-dropdown-trigger"><Link href={base} onClick={close}>{workspace&&<CourseIcon size={19}/>}Courses</Link><button ref={button} type="button" aria-label="Expand courses" aria-expanded={open} onClick={()=>setOpen(v=>!v)}><CaretDown size={16}/></button></div>{open&&<div className="course-dropdown-menu"><Link href={base} onClick={close}>{admin?'Manage all courses':'All courses'}</Link>{catalog.map(c=><Link key={c.id} href={(admin?base:workspace&&c.status==='available'?base:'/courses')+'/'+c.id} onClick={close}><span>{c.shortName}</span>{c.status!=='available'&&<small>Coming soon</small>}</Link>)}</div>}</div>
}
export function CourseGrid({workspace=false,featured=false,initial}:{workspace?:boolean;featured?:boolean;initial?:readonly Course[]}){
 const catalog=usePublicCourses(initial),categories=[...new Set(catalog.map(c=>c.category))];const [query,setQuery]=useState(''),[category,setCategory]=useState('All');
 const list=featured?catalog.slice(0,6):catalog.filter(c=>(category==='All'||c.category===category)&&[c.name,c.shortName,c.category,c.description].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
 return <div className="course-catalog">
  {!featured&&<div className="course-filters"><label className="course-search"><MagnifyingGlass size={20}/><input placeholder="Search courses…" aria-label="Search courses" value={query} onChange={e=>setQuery(e.target.value)}/></label><label className="course-select"><span className="sr-only">Filter by category</span><select value={category} onChange={e=>setCategory(e.target.value)}><option value="All">All categories</option>{categories.map(c=><option key={c}>{c}</option>)}</select></label></div>}
  <div className="course-grid">{list.map(c=><CourseCard key={c.id} course={c} workspace={workspace}/>)}</div>
  {!list.length&&<div className="course-empty"><BookOpenText size={30}/><p>No courses match your search.</p><button className="btn secondary" onClick={()=>{setQuery('');setCategory('All')}}>Clear filters</button></div>}
 </div>
}
