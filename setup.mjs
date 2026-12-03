// Uso: node setup.mjs  (precisa de Node 18+). Publica o Worker, define o token e grava a URL no config.js
import {spawnSync} from 'node:child_process';import fs from 'node:fs';import rl from 'node:readline/promises';
const run=(a,o={})=>spawnSync('npx',['wrangler',...a],{shell:true,encoding:'utf8',...o});
console.log('1/3 Login no Cloudflare (abre o navegador)...');
if(run(['login'],{stdio:'inherit'}).status)process.exit(1);
console.log('2/3 Publicando o Worker...');
const d=run(['deploy']);console.log(d.stdout,d.stderr);
const url=(d.stdout+d.stderr).match(/https:\/\/[\w.-]+\.workers\.dev/)?.[0];
if(d.status||!url){console.log('Falhou. Confira a mensagem acima.');process.exit(1)}
const q=rl.createInterface({input:process.stdin,output:process.stdout});
const tk=(await q.question('3/3 Crie uma SENHA de administrador (token): ')).trim();q.close();
if(tk.length<8){console.log('Use pelo menos 8 caracteres.');process.exit(1)}
const s=run(['secret','put','ADMIN_TOKEN'],{input:tk});if(s.status){console.log(s.stderr);process.exit(1)}
fs.writeFileSync('config.js',fs.readFileSync('config.js','utf8').replace(/API:'[^']*'/,`API:'${url}'`));
console.log(`\nPronto! Worker: ${url}\nconfig.js atualizado. Publique os arquivos e, no painel, clique em Token e cole sua senha.`);
