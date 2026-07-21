import type { DocumentTemplate, FormTemplate, SchoolProfile } from '../types';

export function generateDocument(form: FormTemplate, p: SchoolProfile, values: Record<string,string>){
  const date=values.date||new Date().toISOString().slice(0,10);
  const rows = form.fields.filter(f=>!['date','purpose'].includes(f.key)&&values[f.key]).map(f=>`${f.label}: ${values[f.key]}`);
  const sequence=['라','마','바','사','아','자','차','카','타','파','하'];
  return `${form.title}\n\n1. 관련: ${p.schoolName} ${p.schoolYear}학년도 늘봄학교 운영계획\n2. ${values.purpose||form.description}\n\n  가. 시행일: ${date}\n  나. 대상: ${p.schoolName} 초등돌봄교실 학생 ${p.studentCount}명\n  다. 운영 시간: ${p.startTime} ~ ${p.endTime}\n${rows.map((r,i)=>`  ${sequence[i]??`${i+4}`}. ${r}`).join('\n')}\n\n붙임  ${form.title} 1부.  끝.\n\n${date.replaceAll('-','. ')}.\n\n${p.schoolName}장`;
}
export async function exportDocx(title:string, content:string){
  const { Document, HeadingLevel, Packer, Paragraph, TextRun } = await import('docx');
  const doc=new Document({sections:[{properties:{},children:[new Paragraph({heading:HeadingLevel.TITLE,children:[new TextRun({text:title,bold:true})]}),...content.split('\n').map(x=>new Paragraph({children:[new TextRun({text:x,size:22})],spacing:{after:120}}))]}]});
  const blob=await Packer.toBlob(doc); download(blob,`${title}.docx`);
}
export function exportHangulHtml(title:string,content:string){
  const safe=(value:string)=>value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const body=content.split('\n').map((line,index)=>index===0?`<h1>${safe(line)}</h1>`:`<p>${line?safe(line):'&nbsp;'}</p>`).join('');
  const html=`<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>${safe(title)}</title><style>@page{size:A4;margin:16mm}body{font-family:"함초롬바탕","바탕",serif;max-width:178mm;margin:0 auto;font-size:11pt;line-height:1.8;color:#111}h1{text-align:center;font-size:18pt;margin:20mm 0 15mm}p{margin:0;min-height:1.8em}</style></head><body>${body}</body></html>`;
  download(new Blob(['\ufeff',html],{type:'text/html;charset=utf-8'}),`${title}-한글용.html`);
}
export function applyDocumentTemplate(template:DocumentTemplate,profile:SchoolProfile,values:Record<string,string>,fallbackTitle:string){
  const tokens:Record<string,string>={
    학교명:profile.schoolName,학년도:profile.schoolYear,담당부서:profile.departmentName,담당자:profile.managerName,
    학교연락처:profile.officePhone,지역:profile.region,교실수:String(profile.classCount),학생수:String(profile.studentCount),
    시작시간:profile.startTime,종료시간:profile.endTime,서식명:fallbackTitle,...values,
  };
  let result=template.content.replace(/\{\{\s*([^{}]+?)\s*\}\}/g,(_,key:string)=>tokens[key]??tokens[key.replace(/^입력:/,'')]??`{{${key}}}`);
  const sourcePairs=[...Object.entries(template.sourceValues??{}).map(([key,value])=>[value,values[key]??value] as const),...Object.entries(template.sourceProfile??{}).map(([key,value])=>[String(value??''),String(profile[key as keyof SchoolProfile]??value??'')] as const)]
    .filter(([from,to])=>from&&to&&from!==to).sort((a,b)=>b[0].length-a[0].length);
  for(const [from,to] of sourcePairs) result=result.split(from).join(to);
  return result;
}
export function templateTextFromDocument(content:string,profile:SchoolProfile,values:Record<string,string>){
  const replacements:[string,string][]=[
    [profile.schoolName,'{{학교명}}'],[profile.schoolYear,'{{학년도}}'],[profile.departmentName,'{{담당부서}}'],[profile.managerName,'{{담당자}}'],
    [profile.officePhone,'{{학교연락처}}'],[String(profile.studentCount),'{{학생수}}'],[profile.startTime,'{{시작시간}}'],[profile.endTime,'{{종료시간}}'],
    ...Object.entries(values).map(([key,value])=>[value,`{{${key}}}`] as [string,string]),
  ];
  let result=content;
  for(const [from,to] of replacements.filter(([from])=>Boolean(from)).sort((a,b)=>b[0].length-a[0].length)) result=result.split(from).join(to);
  return result;
}
export function download(blob:Blob,name:string){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),500)}
export function maskPii(input:string){return input.replace(/\b\d{2,3}-\d{3,4}-\d{4}\b/g,'[연락처]').replace(/\b\d{6}-[1-4]\d{6}\b/g,'[주민등록번호]').replace(/([가-힣]{2,4})(?=\s*(학생|보호자|강사))/g,'[이름]');}
