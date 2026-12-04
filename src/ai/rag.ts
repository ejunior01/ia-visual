/**
 * RAG de brinquedo: chunking, BM25 (lexical), busca "vetorial" por conceitos, fusão RRF e reranking.
 * Os "embeddings" aqui mapeiam palavras para conceitos à mão, para que sinônimos se encontrem,
 * que é justamente o que um modelo de embeddings de verdade aprende.
 */
import { cosine } from './vectors';
import { terms } from './text';

export interface Doc { id: string; title: string; text: string }

export const DOCS: Doc[] = [
  { id: 'reembolso', title: 'Política de reembolso', text: 'Você pode solicitar o estorno integral em até 7 dias após a compra. Depois disso, devolvemos o valor proporcional ao período não usado. O dinheiro volta no mesmo meio de pagamento em até 2 faturas.' },
  { id: 'e4012', title: 'Erro E-4012 no checkout', text: 'O código E-4012 indica que a operadora do cartão recusou a cobrança. Confira o limite disponível, a data de validade e se compras online estão liberadas. Tente outro cartão ou Pix.' },
  { id: 'senha', title: 'Trocar a senha', text: 'Em Conta > Segurança, clique em Redefinir senha. Enviaremos um link válido por 30 minutos para o e-mail cadastrado.' },
  { id: '2fa', title: 'Verificação em duas etapas', text: 'Ative a autenticação em dois fatores com um aplicativo autenticador. Guarde os códigos de recuperação: sem eles, perder o celular bloqueia o acesso.' },
  { id: 'planos', title: 'Planos e preços', text: 'O plano Básico custa R$ 29 por mês e inclui 3 projetos. O plano Pro custa R$ 99 por mês, projetos ilimitados e prioridade no suporte. Pagamento anual tem 2 meses grátis.' },
  { id: 'cancelar', title: 'Cancelar a assinatura', text: 'Para encerrar a assinatura, vá em Conta > Plano > Cancelar. O acesso continua até o fim do ciclo já pago e não há multa.' },
  { id: 'exportar', title: 'Exportar seus dados', text: 'Em Configurações > Dados, gere um arquivo ZIP com projetos, comentários e anexos. O link de download chega por e-mail e expira em 24 horas.' },
  { id: 'limites', title: 'Limites da API', text: 'Cada chave da API aceita até 600 requisições por minuto no plano Pro e 60 por minuto no Básico. Acima disso a resposta é HTTP 429 com o cabeçalho Retry-After.' },
  { id: 'webhooks', title: 'Webhooks', text: 'Cadastre uma URL HTTPS para receber eventos como pedido.pago e pedido.cancelado. Validamos cada entrega com uma assinatura HMAC no cabeçalho X-Assinatura.' },
  { id: 'suporte', title: 'Horário de atendimento', text: 'O suporte humano atende de segunda a sexta, das 8h às 20h, pelo chat. Clientes Pro também têm atendimento aos sábados.' },
  { id: 'lgpd', title: 'Privacidade e exclusão de dados', text: 'Pela LGPD você pode pedir a exclusão definitiva da conta e de todos os dados pessoais. Apagamos tudo em até 15 dias, exceto notas fiscais que a lei obriga a guardar.' },
  { id: 'entrega', title: 'Prazo de entrega', text: 'Pedidos físicos saem em 1 dia útil. O prazo do frete aparece no checkout e varia de 2 a 9 dias úteis conforme o CEP.' },
];

/** Dicionário de conceitos: sinônimos caem no mesmo eixo. */
const CONCEPTS: Record<string, string[]> = {
  devolver_dinheiro: ['reembolso', 'estorno', 'devolucao', 'devolvemos', 'devolver', 'dinheiro', 'volta', 'ressarcimento', 'reembolsar'],
  pagamento: ['pagamento', 'cobranca', 'cartao', 'pix', 'fatura', 'faturas', 'checkout', 'operadora', 'recusou', 'recusado', 'compra', 'compras'],
  erro: ['erro', 'codigo', 'falha', 'problema', 'recusou', 'recusado', 'e-4012', 'nao', 'funciona'],
  acesso: ['senha', 'login', 'entrar', 'acesso', 'redefinir', 'autenticacao', 'fatores', 'etapas', 'autenticador', 'conta', 'bloqueia'],
  seguranca: ['seguranca', 'autenticacao', '2fa', 'fatores', 'etapas', 'codigos', 'recuperacao', 'hmac', 'assinatura'],
  preco: ['preco', 'precos', 'custa', 'plano', 'planos', 'mensal', 'mes', 'anual', 'r', 'quanto', 'valor', 'barato'],
  cancelar: ['cancelar', 'encerrar', 'cancelamento', 'sair', 'desistir', 'cancelado'],
  dados: ['dados', 'exportar', 'arquivo', 'zip', 'backup', 'download', 'baixar', 'copia'],
  apagar: ['exclusao', 'apagar', 'apagamos', 'excluir', 'deletar', 'remover', 'definitiva', 'esquecimento'],
  privacidade: ['lgpd', 'privacidade', 'pessoais', 'gdpr'],
  api: ['api', 'chave', 'requisicoes', 'requisicao', 'http', 'chamadas', 'endpoint', '429', 'rate', 'limit', 'limites', 'limite'],
  tempo: ['minuto', 'minutos', 'horas', 'dias', 'prazo', 'hora', 'semana', 'quando', 'demora', 'tempo'],
  eventos: ['webhook', 'webhooks', 'eventos', 'evento', 'notificacao', 'notificar', 'url', 'entrega', 'callback'],
  atendimento: ['suporte', 'atendimento', 'humano', 'chat', 'falar', 'atendente', 'ajuda', 'sabados'],
  envio: ['frete', 'entrega', 'cep', 'pedido', 'pedidos', 'chega', 'chegar', 'envio', 'correio'],
};

const AXES = Object.keys(CONCEPTS);
const INDEX = new Map<string, number[]>();
AXES.forEach((c, i) => CONCEPTS[c].forEach((w) => INDEX.set(w, [...(INDEX.get(w) ?? []), i])));

export function embed(text: string): number[] {
  const v = new Array(AXES.length).fill(0);
  for (const t of terms(text)) for (const i of INDEX.get(t) ?? []) v[i] += 1;
  return v;
}

export function conceptsOf(text: string) {
  const v = embed(text);
  return AXES.filter((_, i) => v[i] > 0);
}

// ---------- chunking ----------

export type ChunkStrategy = 'fixo' | 'frase' | 'paragrafo';
export interface Chunk { id: number; text: string; start: number }

export function chunk(text: string, strategy: ChunkStrategy, size: number, overlap: number): Chunk[] {
  if (strategy === 'paragrafo') return text.split(/\n\s*\n/).map((t, i) => ({ id: i, text: t.trim(), start: 0 })).filter((c) => c.text);
  if (strategy === 'frase') {
    const sents = text.match(/[^.!?\n]+[.!?]?/g)?.map((s) => s.trim()).filter(Boolean) ?? [];
    const out: Chunk[] = [];
    let cur: string[] = [];
    let words = 0;
    for (const s of sents) {
      const w = s.split(/\s+/).length;
      if (words + w > size && cur.length) {
        out.push({ id: out.length, text: cur.join(' '), start: 0 });
        cur = overlap > 0 ? cur.slice(-1) : [];
        words = cur.reduce((a, x) => a + x.split(/\s+/).length, 0);
      }
      cur.push(s);
      words += w;
    }
    if (cur.length) out.push({ id: out.length, text: cur.join(' '), start: 0 });
    return out;
  }
  const ws = text.split(/\s+/).filter(Boolean);
  const step = Math.max(1, size - Math.min(overlap, size - 1));
  const out: Chunk[] = [];
  for (let i = 0; i < ws.length; i += step) {
    out.push({ id: out.length, text: ws.slice(i, i + size).join(' '), start: i });
    if (i + size >= ws.length) break;
  }
  return out;
}

// ---------- BM25 ----------

export function bm25(docs: { id: string; text: string }[], query: string, k1 = 1.2, b = 0.75) {
  const toks = docs.map((d) => terms(d.text));
  const avg = toks.reduce((a, t) => a + t.length, 0) / (docs.length || 1);
  const qs = [...new Set(terms(query))];
  return docs
    .map((d, i) => {
      let score = 0;
      for (const q of qs) {
        const n = toks.filter((t) => t.includes(q)).length;
        if (!n) continue;
        const idf = Math.log(1 + (docs.length - n + 0.5) / (n + 0.5));
        const f = toks[i].filter((t) => t === q).length;
        score += idf * ((f * (k1 + 1)) / (f + k1 * (1 - b + (b * toks[i].length) / avg)));
      }
      return { id: d.id, score };
    })
    .sort((a, b) => b.score - a.score);
}

export function vectorSearch(docs: { id: string; text: string; title?: string }[], query: string) {
  const q = embed(query);
  return docs.map((d) => ({ id: d.id, score: cosine(q, embed(`${d.title ?? ''} ${d.text}`)) })).sort((a, b) => b.score - a.score);
}

/** Reciprocal Rank Fusion: soma 1/(k + posição) de cada lista. */
export function rrf(lists: { id: string; score: number }[][], k = 60) {
  const acc = new Map<string, number>();
  for (const list of lists)
    list.forEach((r, i) => {
      if (r.score > 0) acc.set(r.id, (acc.get(r.id) ?? 0) + 1 / (k + i + 1));
    });
  return [...acc.entries()].map(([id, score]) => ({ id, score })).sort((a, b) => b.score - a.score);
}

/**
 * "Cross-encoder" simulado: olha consulta e documento juntos.
 * Premia conceitos em comum, termos exatos e o título bater com a intenção.
 */
export function rerank(docs: Doc[], query: string, ids: string[]) {
  const qv = embed(query);
  const qt = new Set(terms(query));
  return ids
    .map((id) => {
      const d = docs.find((x) => x.id === id)!;
      const dv = embed(`${d.title} ${d.text}`);
      const tv = embed(d.title);
      const exact = terms(d.text).filter((t) => qt.has(t)).length;
      const score = cosine(qv, dv) + 0.6 * cosine(qv, tv) + 0.15 * exact;
      return { id, score };
    })
    .sort((a, b) => b.score - a.score);
}

export type SearchMode = 'bm25' | 'vetorial' | 'hibrida';

export function search(query: string, mode: SearchMode, useRerank: boolean, docs = DOCS) {
  let ranked: { id: string; score: number }[];
  if (mode === 'bm25') ranked = bm25(docs, query);
  else if (mode === 'vetorial') ranked = vectorSearch(docs, query);
  else ranked = rrf([bm25(docs, query), vectorSearch(docs, query)]);
  ranked = ranked.filter((r) => r.score > 0);
  if (useRerank) ranked = rerank(docs, query, ranked.slice(0, 6).map((r) => r.id)).concat(ranked.slice(6));
  return ranked;
}

export const QUERIES: { q: string; relevant: string[] }[] = [
  { q: 'como peço meu dinheiro de volta?', relevant: ['reembolso'] },
  { q: 'deu E-4012 na hora de pagar', relevant: ['e4012'] },
  { q: 'quantas chamadas por minuto posso fazer na API?', relevant: ['limites'] },
  { q: 'quero apagar minha conta e todos os meus dados', relevant: ['lgpd'] },
  { q: 'perdi o celular e não consigo entrar', relevant: ['2fa', 'senha'] },
  { q: 'quando chega meu pedido?', relevant: ['entrega'] },
];

/** recall@k e MRR de um modo de busca nas consultas rotuladas. */
export function evaluate(mode: SearchMode, useRerank: boolean, k: number) {
  let recall = 0;
  let mrr = 0;
  const rows = QUERIES.map(({ q, relevant }) => {
    const ids = search(q, mode, useRerank).map((r) => r.id);
    const top = ids.slice(0, k);
    const hit = relevant.filter((r) => top.includes(r)).length / relevant.length;
    const first = ids.findIndex((id) => relevant.includes(id));
    const rr = first >= 0 ? 1 / (first + 1) : 0;
    recall += hit;
    mrr += rr;
    return { q, hit, rank: first + 1, top };
  });
  return { recall: recall / QUERIES.length, mrr: mrr / QUERIES.length, rows };
}

/** Documento do laboratório de chunking: a resposta da pergunta fica em duas frases seguidas. */
export const MANUAL = `Manual do plantão de infraestrutura. Este documento descreve como funciona o plantão da equipe de plataforma, quem acionar e o que fazer nos primeiros minutos de um incidente.

Durante a semana, de segunda a sexta, o plantão é da equipe A, que acompanha os alertas das 8h às 20h. Fora desse horário os alertas críticos vão para o celular do responsável da semana.

Nos fins de semana e feriados, o plantão é feito pela equipe B, que trabalha em escala de doze horas. O telefone da equipe B é (11) 4002-8922 e deve ser usado só para incidentes de severidade 1 ou 2.

Ao receber um alerta, confirme o recebimento em até cinco minutos. Abra um canal de incidente, nomeie um coordenador e registre a linha do tempo desde o primeiro sinal.

Depois que o serviço voltar, escreva o postmortem em até três dias úteis, sem procurar culpados, com causa raiz e ações de acompanhamento.`;

export const MANUAL_QUERY = 'telefone do plantão no fim de semana';

export function chunkAnswer(chunks: Chunk[]) {
  const ranked = bm25(chunks.map((c) => ({ id: String(c.id), text: c.text })), MANUAL_QUERY + ' fins semana feriados equipe');
  const top = chunks[Number(ranked[0]?.id ?? 0)];
  const hasPhone = top.text.includes('4002-8922');
  const hasWhen = /fins de semana/.test(top.text);
  return { top, complete: hasPhone && hasWhen, hasPhone, hasWhen };
}
