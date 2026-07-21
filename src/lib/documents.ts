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

function mergeSchoolTemplateXml(xml:string,content:string){
  const paragraphPattern=/<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g;
  const markerParagraph=[...xml.matchAll(paragraphPattern)].find(match=>paragraphText(match[0]).replace(/\s/g,'').includes(SCHOOL_TEMPLATE_MARKER))?.[0];
  if(!markerParagraph)throw new Error('{{본문}} 표시를 찾을 수 없습니다. 템플릿을 다시 등록해 주세요.');
  const opening=markerParagraph.match(/^<w:p(?:\s[^>]*)?>/)?.[0]??'<w:p>';
  const pPr=markerParagraph.match(/<w:pPr(?:\s[^>]*)?>[\s\S]*?<\/w:pPr>/)?.[0]??'';
  const rPr=markerParagraph.match(/<w:rPr(?:\s[^>]*)?>[\s\S]*?<\/w:rPr>/)?.[0]??'';
  const replacement=content.split('\n').map(line=>`${opening}${pPr}<w:r>${rPr}<w:t xml:space="preserve">${xmlEscape(line||' ')}</w:t></w:r></w:p>`).join('');
  return xml.replace(markerParagraph,replacement);
}

export async function exportWithSchoolTemplate(template:DocumentTemplate,content:string,title:string){
  if(template.format!=='docx'||!template.fileDataBase64)throw new Error('적용 가능한 DOCX 템플릿이 아닙니다.');
  const zip=await JSZip.loadAsync(base64Bytes(template.fileDataBase64));
  const entry=zip.file('word/document.xml');
  if(!entry)throw new Error('템플릿 본문을 찾을 수 없습니다.');
  const xml=await entry.async('string');
  zip.file('word/document.xml',mergeSchoolTemplateXml(xml,content));
  const blob=await zip.generateAsync({type:'blob',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
  download(blob,`${safeFileName(title)}-${safeFileName(template.name)}.docx`);
}

const elements=(node:Node)=>Array.from(node.childNodes).filter(child=>child.nodeType===1) as Element[];
const descendants=(node:Element,name:string)=>Array.from(node.getElementsByTagNameNS('*',name));
const wordValue=(node:Element,name:string)=>descendants(node,name)[0]?.getAttribute('w:val')??descendants(node,name)[0]?.getAttribute('val')??'';

async function previewImages(zip:JSZip,partPath:string){
  const partName=partPath.split('/').pop()??'';
  const rels=zip.file(`word/_rels/${partName}.rels`);
  const images:Record<string,string>={};
  if(!rels)return images;
  const relDoc=new DOMParser().parseFromString(await rels.async('string'),'application/xml');
  await Promise.all(Array.from(relDoc.getElementsByTagNameNS('*','Relationship')).map(async rel=>{
    const id=rel.getAttribute('Id')??'';
    const target=(rel.getAttribute('Target')??'').replace(/^\.\.\//,'');
    if(!id||!target.includes('media/'))return;
    const path=target.startsWith('word/')?target:`word/${target}`;
    const image=zip.file(path);
    if(!image)return;
    const ext=path.split('.').pop()?.toLowerCase();
    const mime=ext==='jpg'||ext==='jpeg'?'image/jpeg':ext==='gif'?'image/gif':ext==='svg'?'image/svg+xml':'image/png';
    images[id]=`data:${mime};base64,${await image.async('base64')}`;
  }));
  return images;
}

function renderInline(node:Element,imageMap:Record<string,string>):string{
  if(node.localName==='t')return xmlEscape(node.textContent??'');
  if(node.localName==='br')return '<br>';
  if(node.localName==='tab')return '<span class="docx-tab">&emsp;</span>';
  if(node.localName==='drawing'||node.localName==='pict'){
    const embed=descendants(node,'blip')[0]?.getAttribute('r:embed')??descendants(node,'blip')[0]?.getAttribute('embed')??'';
    return imageMap[embed]?`<img class="docx-image" src="${imageMap[embed]}" alt="양식 이미지">`:'<span class="docx-image-placeholder">이미지</span>';
  }
  return elements(node).map(child=>renderInline(child,imageMap)).join('');
}

function renderRun(run:Element,imageMap:Record<string,string>){
  let html=elements(run).filter(child=>child.localName!=='rPr').map(child=>renderInline(child,imageMap)).join('');
  const properties=descendants(run,'rPr')[0];
  if(properties){
    if(descendants(properties,'b').length)html=`<strong>${html}</strong>`;
    if(descendants(properties,'i').length)html=`<em>${html}</em>`;
    if(descendants(properties,'u').length)html=`<u>${html}</u>`;
    const size=Number(wordValue(properties,'sz'))/2;
    if(size>0&&size<40)html=`<span style="font-size:${size}pt">${html}</span>`;
  }
  return html;
}

function renderParagraph(paragraph:Element,imageMap:Record<string,string>){
  const body=elements(paragraph).filter(child=>child.localName!=='pPr').map(child=>{
    if(child.localName==='r')return renderRun(child,imageMap);
    return elements(child).filter(item=>item.localName==='r').map(run=>renderRun(run,imageMap)).join('');
  }).join('');
  const alignment=wordValue(paragraph,'jc');
  const style=alignment==='center'?'text-align:center':alignment==='right'?'text-align:right':alignment==='both'?'text-align:justify':'';
  return `<p${style?` style="${style}"`:''}>${body||'&nbsp;'}</p>`;
}

function renderTable(table:Element,imageMap:Record<string,string>):string{
  const rows:string=elements(table).filter(child=>child.localName==='tr').map(row=>`<tr>${elements(row).filter(child=>child.localName==='tc').map(cell=>`<td>${elements(cell).filter(child=>child.localName==='p'||child.localName==='tbl').map(child=>child.localName==='tbl'?renderTable(child,imageMap):renderParagraph(child,imageMap)).join('')}</td>`).join('')}</tr>`).join('');
  return `<table class="docx-table"><tbody>${rows}</tbody></table>`;
}

async function renderDocxPart(zip:JSZip,path:string,xml:string){
  const doc=new DOMParser().parseFromString(xml,'application/xml');
  const root=doc.documentElement.localName==='document'?descendants(doc.documentElement,'body')[0]:doc.documentElement;
  const imageMap=await previewImages(zip,path);
  return elements(root).filter(child=>child.localName==='p'||child.localName==='tbl').map(child=>child.localName==='tbl'?renderTable(child,imageMap):renderParagraph(child,imageMap)).join('');
}

export async function buildSchoolTemplatePreview(template:DocumentTemplate,content:string){
  if(template.format!=='docx'||!template.fileDataBase64)throw new Error('미리볼 수 있는 DOCX 양식이 아닙니다.');
  const zip=await JSZip.loadAsync(base64Bytes(template.fileDataBase64));
  const documentEntry=zip.file('word/document.xml');
  if(!documentEntry)throw new Error('템플릿 본문을 찾을 수 없습니다.');
  const merged=mergeSchoolTemplateXml(await documentEntry.async('string'),content);
  const headerPaths=Object.keys(zip.files).filter(path=>/^word\/header\d+\.xml$/i.test(path)).sort();
  const footerPaths=Object.keys(zip.files).filter(path=>/^word\/footer\d+\.xml$/i.test(path)).sort();
  const headers=(await Promise.all(headerPaths.map(async path=>renderDocxPart(zip,path,await zip.file(path)!.async('string'))))).join('');
  const body=await renderDocxPart(zip,'word/document.xml',merged);
  const footers=(await Promise.all(footerPaths.map(async path=>renderDocxPart(zip,path,await zip.file(path)!.async('string'))))).join('');
  return `${headers?`<header class="docx-header">${headers}</header>`:''}<section class="docx-body">${body}</section>${footers?`<footer class="docx-footer">${footers}</footer>`:''}`;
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
