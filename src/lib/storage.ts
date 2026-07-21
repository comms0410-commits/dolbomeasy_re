import type { Workspace } from '../types';

const DB='dolbom-easy-ai'; const STORE='workspaces'; const KEY='current';
const openDb = () => new Promise<IDBDatabase>((resolve,reject)=>{
  const req=indexedDB.open(DB,1); req.onupgradeneeded=()=>req.result.createObjectStore(STORE);
  req.onsuccess=()=>resolve(req.result); req.onerror=()=>reject(req.error);
});
export async function saveWorkspace(data: Workspace){ const db=await openDb(); return new Promise<void>((res,rej)=>{const r=db.transaction(STORE,'readwrite').objectStore(STORE).put(data,KEY);r.onsuccess=()=>res();r.onerror=()=>rej(r.error)}); }
export async function loadWorkspace(){ const db=await openDb(); return new Promise<Workspace|null>((res,rej)=>{const r=db.transaction(STORE).objectStore(STORE).get(KEY);r.onsuccess=()=>{const value=r.result as Workspace|undefined;res(value?{...value,drafts:value.drafts??{},documentTemplates:value.documentTemplates??{}}:null)};r.onerror=()=>rej(r.error)}); }
export async function clearWorkspace(){ const db=await openDb(); return new Promise<void>((res,rej)=>{const r=db.transaction(STORE,'readwrite').objectStore(STORE).delete(KEY);r.onsuccess=()=>res();r.onerror=()=>rej(r.error)}); }

export const blankProfile = {schoolName:'',schoolYear:'2026',departmentName:'늘봄지원실',managerName:'',officePhone:'',region:'',classCount:2,studentCount:40,startTime:'13:00',endTime:'17:00'};
export function demoWorkspace(): Workspace { const now=new Date().toISOString(); return {id:crypto.randomUUID(),workspaceName:'해솔초 2026 돌봄업무',schoolProfile:{...blankProfile,schoolName:'해솔초등학교',managerName:'돌봄 담당자',officePhone:'02-123-4567',region:'서울특별시',studentCount:42},createdAt:now,updatedAt:now,drafts:{},documentTemplates:{}}; }
