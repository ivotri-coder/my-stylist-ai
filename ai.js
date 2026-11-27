// Módulo de IA — usa a API do Claude direto do navegador (app pessoal; a chave fica só neste navegador).
const MODELO = 'claude-sonnet-5-5';
const CATS_IA = 'Camisa, Camiseta, Polo, Calça, Bermuda, Blazer, Jaqueta, Suéter, Sapato, Tênis, Acessório';

async function chamar(content, system, max_tokens = 1024) {
  const key = localStorage.getItem('apiKey');
  if (!key) throw new Error('Cadastre sua chave da API na aba Consultor.');
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': key,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({ model: MODELO, max_tokens, system, messages: [{ role: 'user', content }] }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error?.message || 'Erro na API (' + r.status + ')');
  return j.content.filter(b => b.type === 'text').map(b => b.text).join('');
}

// Extrai o primeiro objeto JSON da resposta (o modelo às vezes cerca com ```json).
function json(txt) {
  const m = txt.match(/\{[\s\S]*\}/);
  if (!m) throw new Error('A IA não devolveu JSON válido.');
  return JSON.parse(m[0]);
}

const resumo = pecas => pecas.map(p => `${p.id} | ${p.nome} | ${p.categoria} | cor ${p.cor} | ${p.estacao} | ${p.tags.join(', ')} | usada ${p.usos}x`).join('\n');
const perfil = () => localStorage.getItem('perfil') || 'não informado';

window.StylistAI = {
  get enabled() { return !!localStorage.getItem('apiKey'); },

  async analisarPeca(fotoDataUrl) {
    const [, media, data] = fotoDataUrl.match(/^data:(.+?);base64,(.+)$/);
    return json(await chamar([
      { type: 'image', source: { type: 'base64', media_type: media, data } },
      { type: 'text', text: `Analise a peça de roupa. Responda só JSON: {"nome": "nome curto em pt-BR", "categoria": uma de [${CATS_IA}], "cor": "#hex da cor principal", "estacao": uma de [Todas, Verão, Inverno, Meia-estação], "tags": ["3 a 5 etiquetas de estilo/ocasião"]}` },
    ], 'Você é um consultor de moda que cataloga peças de um guarda-roupa.', 400));
  },

  async sugerirLook(pecas, { ocasiao, clima } = {}) {
    const r = json(await chamar(
      `Guarda-roupa (id | nome | categoria | cor | estação | etiquetas | usos):\n${resumo(pecas)}\n\nOcasião: ${ocasiao || 'dia a dia'}. Clima: ${clima || 'não informado'}.\nMonte UM look só com peças da lista, dando preferência a peças pouco usadas quando fizer sentido. Responda só JSON: {"nome": "nome do look", "ids": ["ids das peças"], "explicacao": "2-3 frases do porquê"}`,
      `Você é um consultor de imagem pessoal. Perfil do cliente: ${perfil()}`, 600));
    r.ids = r.ids.filter(id => pecas.some(p => p.id === id)); // descarta ids inventados
    return r;
  },

  async consultar(pergunta, pecas) {
    return chamar(
      `Meu guarda-roupa:\n${resumo(pecas) || '(vazio)'}\n\nPergunta: ${pergunta}`,
      `Você é um consultor de imagem pessoal, direto e prático, em pt-BR. Perfil do cliente: ${perfil()}. Use as peças do guarda-roupa pelo nome quando sugerir combinações e aponte o que falta comprar só se for útil.`, 1200);
  },
};
