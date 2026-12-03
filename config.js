/* Configuração PÚBLICA (usada pela loja e pelo painel) */
const CFG={
  DB:'https://contas1-380eb-default-rtdb.firebaseio.com', // contas + catálogo (/catalog.json)
  API:'', // URL do Worker Cloudflare, ex.: 'https://evolution-api.SEU-USUARIO.workers.dev' (uploads R2 + backup do catálogo)
  REFRESH:30000 // atualização automática (ms)
};