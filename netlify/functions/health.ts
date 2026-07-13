import type { Handler } from '@netlify/functions';
export const handler:Handler=async()=>({statusCode:200,headers:{'Content-Type':'application/json'},body:JSON.stringify({ok:true,service:'dolbom-easy-ai',aiConfigured:Boolean(process.env.OPENAI_API_KEY)})});
