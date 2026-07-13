import type { FormTemplate, SchoolProfile } from '../types';

export function generateDocument(form: FormTemplate, p: SchoolProfile, values: Record<string,string>){
  const date=values.date||new Date().toISOString().slice(0,10);
  const rows = form.fields.filter(f=>f.key!=='date'&&values[f.key]).map(f=>`${f.label}: ${values[f.key]}`);
  return `${form.title}\n\n1. 관련: ${p.schoolName} ${p.schoolYear}학년도 늘봄학교 운영계획\n2. ${values.purpose||form.description}\n\n  가. 시행일: ${date}\n  나. 대상: ${p.schoolName} 초등돌봄교실 학생 ${p.studentCount}명\n  다. 운영 시간: ${p.startTime} ~ ${p.endTime}\n${rows.map((r,i)=>`  ${String.fromCharCode(46972+i)}. ${r}`).join('\n')}\n\n붙임  ${form.title} 1부.  끝.\n\n${date.replaceAll('-','. ')}.\n\n${p.schoolName}장`;
}
export async function exportDocx(title:string, content:string){
  const { Document, HeadingLevel, Packer, Paragraph, TextRun } = await import('docx');
  const doc=new Document({sections:[{properties:{},children:[new Paragraph({heading:HeadingLevel.TITLE,children:[new TextRun({text:title,bold:true})]}),...content.split('\n').map(x=>new Paragraph({children:[new TextRun({text:x,size:22})],spacing:{after:120}}))]}]});
  const blob=await Packer.toBlob(doc); download(blob,`${title}.docx`);
}
export function download(blob:Blob,name:string){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),500)}
export function maskPii(input:string){return input.replace(/\b\d{2,3}-\d{3,4}-\d{4}\b/g,'[연락처]').replace(/\b\d{6}-[1-4]\d{6}\b/g,'[주민등록번호]').replace(/([가-힣]{2,4})(?=\s*(학생|보호자|강사))/g,'[이름]');}
