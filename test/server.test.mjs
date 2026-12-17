import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer,generateDraft,validateBrief} from '../server.mjs';

const body={ideaStatus:'Đã duyệt',title:'An tâm cho cả nhà',brief:'Gắn kết, không hứa chi trả',channel:'Facebook',secret:'not forwarded'};
const fakeResponse=()=>new Response(JSON.stringify({status:'completed',output:[{type:'message',content:[{type:'output_text',text:'Bản nháp Affina'}]}]}));
test('gửi đúng brief, khóa không trong body; chỉ lấy văn bản',async()=>{
  const brief=validateBrief(body);
  assert.equal(brief.secret,undefined);
  const result=await generateDraft(brief,{apiKey:'test-secret',model:'test-model',fetchImpl:async(url,options)=>{
    assert.equal(url,'https://api.openai.com/v1/responses');
    assert.equal(options.headers.Authorization,'Bearer test-secret');
    const payload=JSON.parse(options.body);
    assert.equal(payload.model,'test-model');
    assert.equal(payload.store,false);
    assert.equal(JSON.parse(payload.input).title,body.title);
    assert.ok(!options.body.includes('test-secret'));
    return fakeResponse();
  }});
  assert.equal(result.draft,'Bản nháp Affina');
});
test('chặn chưa duyệt, đầu vào sai hoặc quá dài',()=>{
  for(const value of [{...body,ideaStatus:'Ý tưởng mới'},{...body,title:''},{...body,brief:'a'.repeat(12001)},{...body,words:-1}])assert.throws(()=>validateBrief(value));
});
test('API lỗi / thiếu nội dung không trả bản nháp',async()=>{
  await assert.rejects(generateDraft(body,{apiKey:'',model:'test'}),{status:503});
  await assert.rejects(generateDraft(body,{apiKey:'test',model:'test',fetchImpl:async()=>new Response('',{status:429})}),{status:429});
  await assert.rejects(generateDraft(body,{apiKey:'test',model:'test',fetchImpl:async()=>new Response(JSON.stringify({status:'incomplete'}))}),{status:502});
});
test('HTTP auth, CSRF, đường dẫn bí mật và API thành công',async()=>{
  // Proxy-style Host header on an ephemeral loopback port.
  const origin='http://localhost:3000';
  const password='test-password-only';
  const server=createServer({origin,password,apiKey:'fake',model:'mock',fetchImpl:async()=>fakeResponse()});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  try{
    const target='http://127.0.0.1:'+server.address().port;
    const request=(path,options={})=>new Promise((resolve,reject)=>{
      import('node:http').then(({request})=>{
        const req=request(target+path,{...options,headers:{Host:'localhost:3000',...options.headers}},res=>{
          const chunks=[];res.on('data',x=>chunks.push(x));res.on('end',()=>resolve({status:res.statusCode,body:Buffer.concat(chunks).toString()}));
        });req.on('error',reject);req.end(options.body);
      });
    });
    const auth={Authorization:'Basic '+Buffer.from('team:'+password).toString('base64')};
    assert.equal((await request('/')).status,401);
    assert.equal((await request('/.env',{headers:auth})).status,404);
    assert.equal((await request('/server.mjs',{headers:auth})).status,404);
    const opts={method:'POST',headers:{...auth,Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(body)};
    assert.equal((await request('/api/ai-content',{...opts,headers:{...opts.headers,Origin:'https://evil.example'}})).status,403);
    const r=await request('/api/ai-content',opts);
    assert.equal(r.status,200);
    assert.equal(JSON.parse(r.body).draft,'Bản nháp Affina');
    assert.equal((await request('/api/ai-content',{...opts,body:JSON.stringify({...body,ideaStatus:'Hủy'})})).status,400);
  }finally{await new Promise(resolve=>server.close(resolve));}
});
test('public origin yêu cầu HTTPS và mật khẩu',()=>{
  assert.throws(()=>createServer({origin:'http://example.com',password:'long-password-1234'}));
  assert.throws(()=>createServer({origin:'https://example.com',password:''}));
});

test('remote AI: only explicitly allowed HTTPS origin, secret access and no-call health probe',async()=>{
  const origin='https://backend.example.com',allowed='https://handdy81.github.io',password='test-password-very-long';
  let calls=0;
  const server=createServer({origin,allowedAppOrigin:allowed,password,apiKey:'test-secret',model:'mock',fetchImpl:async()=>{calls++;return fakeResponse()}});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  try {
    const {request}=await import('node:http');
    const target='http://127.0.0.1:'+server.address().port;
    const req=(path,method='GET',headers={},payload)=>new Promise((resolve,reject)=>{
      const r=request(target+path,{method,headers:{Host:'backend.example.com',...headers}},res=>{
        let body='';res.on('data',c=>body+=c);res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body}));
      });r.on('error',reject);r.end(payload);
    });
    const auth='Basic '+Buffer.from('team:'+password).toString('base64');
    const preflight=await req('/api/ai-content','OPTIONS',{Origin:allowed});
    assert.equal(preflight.status,204);
    assert.equal(preflight.headers['access-control-allow-origin'],allowed);
    assert.match(preflight.headers['access-control-allow-headers'],/Authorization/);
    assert.equal((await req('/api/ai-content','OPTIONS',{Origin:'https://evil.example'})).status,403);
    assert.equal((await req('/api/ai-health','GET',{Origin:allowed})).status,401);
    const health=await req('/api/ai-health','GET',{Origin:allowed,Authorization:auth});
    assert.equal(health.status,200);assert.equal(JSON.parse(health.body).service,'affina-ai');assert.equal(calls,0);
    const result=await req('/api/ai-content','POST',{Origin:allowed,Authorization:auth,'Content-Type':'application/json'},JSON.stringify(body));
    assert.equal(result.status,200);assert.equal(calls,1);
    assert.equal((await req('/api/ai-content','POST',{Origin:'https://evil.example',Authorization:auth,'Content-Type':'application/json'},JSON.stringify(body))).status,403);
    assert.equal((await req('/api/ai-content','POST',{Authorization:auth,'Content-Type':'application/json'},JSON.stringify(body))).status,403);
    assert.equal((await req('/healthz','GET',{Host:'internal-probe'})).status,200);
  } finally {await new Promise(resolve=>server.close(resolve))}
});
test('remote origin requires HTTPS and backend auth',()=>{
  assert.throws(()=>createServer({origin:'https://example.com',password:'long-password-1234',allowedAppOrigin:'http://example.org'}));
  assert.throws(()=>createServer({origin:'http://127.0.0.1:3000',allowedAppOrigin:'https://example.org'}));
});
