import Client from './client';
export default async function Page({params}:{params:Promise<{path?:string[]}>}){return <Client path={(await params).path??[]}/>}
