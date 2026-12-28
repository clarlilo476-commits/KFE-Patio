(function(root){
'use strict';
// Fast client-side feedback. The database RPC repeats these checks before storing text.
const CONTACT=[/[A-Z0-9._%+-]+\s*@\s*[A-Z0-9.-]+\s*\.\s*[A-Z]{2,}/i,/(?:https?:\/\/|www\.)\S+/i,/(?:\+?\s*55\s*)?(?:\(?\s*\d{2}\s*\)?\s*)?(?:9\s*)?\d{4}[\s.-]*\d{4}/,/(?:me chama|chama no|fala comigo|me liga)\s+(?:no\s+)?(?:whats|zap|telefone|celular)/i];
const PROFANITY=['idiota','imbecil','retardado','otário','otario','vagabundo','lixo humano','desgraçado','desgracado','filho da puta','fdp','arrombado','burro','buceta','merda','puta','cu'];
const LOCALITY_HINT=/\b(?:moro em|sou de|estou em|endereço|endereco|bairro|rua|avenida|cep)\b/i;
const CITY=/\b(?:sao paulo|rio de janeiro|brasilia|salvador|fortaleza|belo horizonte|manaus|curitiba|recife|goiania|belem|porto alegre|campinas|guarulhos|niteroi)\b/i;
const GENERIC='A mensagem não foi enviada. Remova contatos, localização ou conteúdo ofensivo e tente novamente.';
function normalize(s){return String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').replace(/[^a-z0-9@.+-]+/g,' ').trim();}
function check(value,{max=240,kind='message'}={}){const s=String(value??'').trim(),n=normalize(s);if(!s||s.length>max||/[\u0000-\u001f\u007f]/.test(s))return {ok:false,reason:'format'};if(CONTACT.some(re=>re.test(s))||LOCALITY_HINT.test(n)||CITY.test(n))return {ok:false,reason:'contact'};if(/[🖕🍆🍑]/u.test(s)||PROFANITY.some(word=>new RegExp('(?:^|\\s)'+normalize(word).replace(/[.*+?^${}()|[\\]\\\\]/g,'\\$&')+'(?:$|\\s)','i').test(n)))return {ok:false,reason:'abuse'};if(kind==='company'&&/^(admin|moderador|suporte|supabase|google)$/i.test(n))return {ok:false,reason:'impersonation'};return {ok:true,value:s};}
root.PatioModeration={check,GENERIC};
if(typeof module!=='undefined')module.exports=root.PatioModeration;
})(typeof window!=='undefined'?window:globalThis);
