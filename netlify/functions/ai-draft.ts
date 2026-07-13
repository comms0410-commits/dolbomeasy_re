import type { Handler } from '@netlify/functions';
import { z } from 'zod';

const schema=z.object({
  mode:z.enum(['draft','review','rewrite','summarize','checklist']), formId:z.string().max(100),
  tone:z.enum(['official','parentNotice','simple','report']).default('official'),
  schoolContext:z.record(z.string(),z.unknown()).default({}), payload:z.record(z.string(),z.unknown()).default({}),
});
const headers={'Content-Type':'application/json','Cache-Control':'no-store'};
const reply=(statusCode:number,body:unknown)=>({statusCode,headers,body:JSON.stringify(body)});
const redact=(v:unknown)=>JSON.stringify(v??{}).replace(/\b\d{2,3}-\d{3,4}-\d{4}\b/g,'[연락처]').replace(/\b\d{6}-[1-4]\d{6}\b/g,'[주민등록번호]').replace(/([가-힣]{2,4})(?=\\?"?\s*(학생|보호자))/g,'[이름]');

export const handler:Handler=async event=>{
  try{
    if(event.httpMethod!=='POST')return reply(405,{ok:false,error:'POST 요청만 허용됩니다.'});
    const maxKb=Number(process.env.MAX_REQUEST_BODY_KB||60);
    if(Buffer.byteLength(event.body||'','utf8')>maxKb*1024)return reply(413,{ok:false,error:'요청 내용이 너무 큽니다.'});
    const allowed=(process.env.ALLOWED_ORIGINS||'').split(',').map(x=>x.trim()).filter(Boolean);
    const origin=event.headers.origin||'';
    if(allowed.length&&origin&&!allowed.includes(origin))return reply(403,{ok:false,error:'허용되지 않은 요청 주소입니다.'});
    const body=schema.parse(JSON.parse(event.body||'{}'));
    const apiKey=process.env.OPENAI_API_KEY;
    if(!apiKey)return reply(503,{ok:false,error:'AI 기능이 아직 연결되지 않았습니다. 관리자에게 API 설정을 요청해 주세요.'});
    const base=(process.env.OPENAI_BASE_URL||'https://api.openai.com/v1').replace(/\/$/,'');
    const response=await fetch(`${base}/chat/completions`,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${apiKey}`},body:JSON.stringify({
      model:process.env.OPENAI_MODEL||'gpt-4.1-mini',temperature:Number(process.env.AI_TEMPERATURE||.2),max_tokens:Number(process.env.AI_MAX_TOKENS||2500),
      response_format:{type:'json_object'},messages:[
        {role:'system',content:'당신은 대한민국 초등학교 돌봄교실 행정문서 작성 보조 AI입니다. 정확하고 간결한 공문체로 작성하며, 제공되지 않은 사실은 만들지 않습니다. 민감정보를 복원하거나 추측하지 않습니다. 결과는 담당자가 검토할 초안입니다. JSON 형식 {"draft":"문서 본문","warnings":["확인사항"],"checklist":["점검항목"]}으로만 답하세요.'},
        {role:'user',content:`모드: ${body.mode}\n서식: ${body.formId}\n문체: ${body.tone}\n학교정보: ${redact(body.schoolContext)}\n입력내용: ${redact(body.payload)}\n학교 현장에서 바로 편집 가능한 한국어 문서 초안을 작성하세요.`}
      ]})});
    if(!response.ok)return reply(502,{ok:false,error:'AI 초안을 만들지 못했습니다. 잠시 후 다시 시도해 주세요.'});
    const json=await response.json() as {choices?:{message?:{content?:string}}[]};
    const content=json.choices?.[0]?.message?.content||'{}';
    let parsed:{draft?:string;warnings?:string[];checklist?:string[]}={};try{parsed=JSON.parse(content)}catch{parsed={draft:content}}
    return reply(200,{ok:true,...parsed});
  }catch(error){
    if(error instanceof z.ZodError)return reply(400,{ok:false,error:'입력 항목을 확인해 주세요.'});
    return reply(500,{ok:false,error:'요청을 처리하는 중 문제가 발생했습니다.'});
  }
};
