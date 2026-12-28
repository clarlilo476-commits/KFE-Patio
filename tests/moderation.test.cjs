const {test}=require('node:test');
const assert=require('node:assert/strict');
const M=require('../moderation.js');
test('moderação bloqueia e-mail, link, telefone, CEP, localidade declarada e ofensa',()=>{
 for(const text of ['fale comigo pessoa@example.com','https://example.com','me chama no Whats 11 99999-1234','CEP 01001-000','moro em Campinas','você é um idiota'])assert.equal(M.check(text).ok,false,text);
});
test('moderação deixa conversa útil e nomes comuns passarem',()=>{
 for(const text of ['O carro está com a revisão em dia?','Tenho interesse no Golf e posso buscar amanhã.','KFE Motors','Ana Carvalho'])assert.equal(M.check(text,{kind:text.includes('Motors')?'company':'message'}).ok,true,text);
});
test('nome que imita serviço de autenticação não pode ser empresa',()=>{
 assert.equal(M.check('Google',{kind:'company'}).ok,false);
 assert.equal(M.check('Google',{kind:'profile'}).ok,true);
});
