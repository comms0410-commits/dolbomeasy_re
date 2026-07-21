import type { DocumentTemplate, FormTemplate, SchoolProfile } from '../types';
import JSZip from 'jszip';

export const SCHOOL_TEMPLATE_MARKER='{{본문}}' as const;
export const MAX_TEMPLATE_BYTES=10*1024*1024;

export type SchoolTemplateAnalysis={
  supported:boolean;
  format?:'docx';
  markerFound:boolean;
  possibleBody:boolean;
  detectedTextLength:number;
  message:string;
};

const xmlDecode=(value:string)=>new DOMParser().parseFromString(`<x>${value}</x>`,'application/xml').documentElement.textContent??'';
const paragraphText=(xml:string)=>xmlDecode([...xml.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g)].map(x=>x[1]).join(''));
const safeFileName=(value:string)=>value.replace(/[\\/:*?"<>|]/g,'-').trim()||'문서';
const xmlEscape=(value:string)=>value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');

export async function analyzeSchoolTemplate(file:File):Promise<SchoolTemplateAnalysis>{
  const ext=file.name.split('.').pop()?.toLowerCase();
  if(file.size>MAX_TEMPLATE_BYTES)return {supported:false,markerFound:false,possibleBody:false,detectedTextLength:0,message:'파일이 10MB를 넘습니다. 그림 용량을 줄인 뒤 다시 저장해 주세요.'};
  if(ext==='hwp')return {supported:false,markerFound:false,possibleBody:false,detectedTextLength:0,message:'HWP는 브라우저에서 서식을 안전하게 분석·삽입하기 어렵습니다. 한/글에서 기존 본문을 지우고 삽입 위치에 {{본문}}을 적은 뒤, 파일 > 다른 이름으로 저장 > Word 문서(.docx)로 저장해 주세요.'};
  if(ext==='hwpx')return {supported:false,markerFound:false,possibleBody:false,detectedTextLength:0,message:'HWPX는 개방형 형식이지만 한/글 버전별 XML 구조 차이로 자동 삽입 결과를 보장하기 어렵습니다. 현재는 한/글에서 Word 문서(.docx)로 저장한 파일을 등록해 주세요.'};
  if(ext==='pdf')return {supported:false,markerFound:false,possibleBody:false,detectedTextLength:0,message:'PDF는 출력 모양은 잘 보존하지만 본문을 다시 편집·삽입하기 위한 양식으로는 적합하지 않습니다. 원본을 DOCX로 저장해 등록해 주세요.'};
  if(ext!=='docx')return {supported:false,markerFound:false,possibleBody:false,detectedTextLength:0,message:'DOCX 파일만 자동 적용 템플릿으로 등록할 수 있습니다.'};
  try{
    const zip=await JSZip.loadAsync(await file.arrayBuffer());
    const entry=zip.file('word/document.xml');
    if(!entry)throw new Error('document.xml missing');
    const xml=await entry.async('string');
    const paragraphs=[...xml.matchAll(/<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g)].map(x=>paragraphText(x[0]));
    const markerFound=paragraphs.some(text=>text.replace(/\s/g,'').includes(SCHOOL_TEMPLATE_MARKER));
    const detectedTextLength=paragraphs.join('').replaceAll(SCHOOL_TEMPLATE_MARKER,'').replace(/\s/g,'').length;
    return {supported:true,format:'docx',markerFound,possibleBody:detectedTextLength>260,detectedTextLength,message:markerFound?'DOCX 양식과 본문 삽입 위치를 확인했습니다.':'본문을 넣을 위치에 {{본문}}이 없습니다. 파일을 수정한 뒤 다시 선택해 주세요.'};
  }catch{return {supported:false,markerFound:false,possibleBody:false,detectedTextLength:0,message:'DOCX 파일을 읽을 수 없습니다. 암호를 해제하고 Word 문서로 다시 저장해 주세요.'}}
}

export function fileToBase64(file:File){return new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]??'');reader.onerror=()=>reject(reader.error);reader.readAsDataURL(file)})}
const base64Bytes=(value:string)=>{const binary=atob(value);const bytes=new Uint8Array(binary.length);for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);return bytes};

export function downloadStoredTemplate(template:DocumentTemplate){
  if(!template.fileDataBase64||!template.fileName)return;
  download(new Blob([base64Bytes(template.fileDataBase64)],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}),template.fileName);
}

export async function exportWithSchoolTemplate(template:DocumentTemplate,content:string,title:string){
  if(template.format!=='docx'||!template.fileDataBase64)throw new Error('적용 가능한 DOCX 템플릿이 아닙니다.');
  const zip=await JSZip.loadAsync(base64Bytes(template.fileDataBase64));
  const entry=zip.file('word/document.xml');
  if(!entry)throw new Error('템플릿 본문을 찾을 수 없습니다.');
  const xml=await entry.async('string');
  const paragraphPattern=/<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g;
  const markerParagraph=[...xml.matchAll(paragraphPattern)].find(match=>paragraphText(match[0]).replace(/\s/g,'').includes(SCHOOL_TEMPLATE_MARKER))?.[0];
  if(!markerParagraph)throw new Error('{{본문}} 표시를 찾을 수 없습니다. 템플릿을 다시 등록해 주세요.');
  const opening=markerParagraph.match(/^<w:p(?:\s[^>]*)?>/)?.[0]??'<w:p>';
  const pPr=markerParagraph.match(/<w:pPr(?:\s[^>]*)?>[\s\S]*?<\/w:pPr>/)?.[0]??'';
  const rPr=markerParagraph.match(/<w:rPr(?:\s[^>]*)?>[\s\S]*?<\/w:rPr>/)?.[0]??'';
  const replacement=content.split('\n').map(line=>`${opening}${pPr}<w:r>${rPr}<w:t xml:space="preserve">${xmlEscape(line||' ')}</w:t></w:r></w:p>`).join('');
  zip.file('word/document.xml',xml.replace(markerParagraph,replacement));
  const blob=await zip.generateAsync({type:'blob',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
  download(blob,`${safeFileName(title)}-${safeFileName(template.name)}.docx`);
}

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
export function download(blob:Blob,name:string){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),500)}
export function maskPii(input:string){return input.replace(/\b\d{2,3}-\d{3,4}-\d{4}\b/g,'[연락처]').replace(/\b\d{6}-[1-4]\d{6}\b/g,'[주민등록번호]').replace(/([가-힣]{2,4})(?=\s*(학생|보호자|강사))/g,'[이름]');}
