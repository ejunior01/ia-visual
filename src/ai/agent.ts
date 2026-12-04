/**
 * Ferramentas de verdade (rodam no navegador) para o laboratório de agentes,
 * e roteiros ReAct para o modo simulado. No modo ao vivo, as mesmas ferramentas
 * são entregues ao Claude.
 */
import { DOCS, search } from './rag';

// ---------- calculadora segura (sem eval) ----------

export function calc(expr: string): number {
  const src = expr.replace(/\s+/g, '').replace(/,/g, '.');
  let i = 0;
  const peek = () => src[i];
  const eat = (c: string) => {
    if (src[i] === c) { i++; return true; }
    return false;
  };
  const number = (): number => {
    const m = /^\d+(\.\d+)?/.exec(src.slice(i));
    if (!m) throw new Error(`esperava um número na posição ${i + 1}`);
    i += m[0].length;
    let v = parseFloat(m[0]);
    if (eat('%')) v /= 100;
    return v;
  };
  const atom = (): number => {
    if (eat('(')) {
      const v = sum();
      if (!eat(')')) throw new Error('faltou fechar parênteses');
      return v;
    }
    if (eat('-')) return -atom();
    if (eat('+')) return atom();
    return number();
  };
  const power = (): number => {
    const base = atom();
    if (eat('^')) return base ** power();
    return base;
  };
  const product = (): number => {
    let v = power();
    for (;;) {
      if (eat('*')) v *= power();
      else if (eat('/')) {
        const d = power();
        if (d === 0) throw new Error('divisão por zero');
        v /= d;
      } else return v;
    }
  };
  const sum = (): number => {
    let v = product();
    for (;;) {
      if (eat('+')) v += product();
      else if (eat('-')) v -= product();
      else return v;
    }
  };
  if (!src) throw new Error('expressão vazia');
  const v = sum();
  if (i < src.length) throw new Error(`caractere inesperado "${peek()}"`);
  return Math.round(v * 1e10) / 1e10;
}

// ---------- ferramentas ----------

export const RATES: Record<string, number> = { BRL: 1, USD: 5.4, EUR: 5.85 }; // cotações fictícias

export interface ToolDef {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  needsApproval?: boolean;
  run: (input: any) => unknown;
}

export const TOOLS: ToolDef[] = [
  {
    name: 'calculadora',
    description: 'Calcula uma expressão aritmética (+ - * / ^, parênteses e %). Use sempre que precisar de uma conta exata, em vez de calcular de cabeça.',
    inputSchema: { type: 'object', properties: { expressao: { type: 'string', description: 'Ex.: "2340 * 0.15" ou "(12+8)/4"' } }, required: ['expressao'] },
    run: ({ expressao }) => ({ resultado: calc(String(expressao)) }),
  },
  {
    name: 'buscar_docs',
    description: 'Busca na central de ajuda da Nuvem (planos, API, reembolso, privacidade, entrega…). Devolve os 2 trechos mais relevantes com id e título.',
    inputSchema: { type: 'object', properties: { consulta: { type: 'string', description: 'Pergunta ou palavras-chave' } }, required: ['consulta'] },
    run: ({ consulta }) =>
      search(String(consulta), 'hibrida', true)
        .slice(0, 2)
        .map((r) => {
          const d = DOCS.find((x) => x.id === r.id)!;
          return { id: d.id, titulo: d.title, trecho: d.text };
        }),
  },
  {
    name: 'converter_moeda',
    description: 'Converte um valor entre BRL, USD e EUR usando a cotação do dia (fictícia neste curso).',
    inputSchema: {
      type: 'object',
      properties: { valor: { type: 'number' }, de: { type: 'string', enum: ['BRL', 'USD', 'EUR'] }, para: { type: 'string', enum: ['BRL', 'USD', 'EUR'] } },
      required: ['valor', 'de', 'para'],
    },
    run: ({ valor, de, para }) => {
      if (!(de in RATES) || !(para in RATES)) throw new Error('moeda não suportada');
      const v = (Number(valor) * RATES[de]) / RATES[para];
      return { valor: Math.round(v * 100) / 100, moeda: para, cotacao: `1 ${para} = ${(RATES[para] / RATES[de]).toFixed(2)} ${de}` };
    },
  },
  {
    name: 'enviar_email',
    description: 'Envia um e-mail. Ação com efeito no mundo: exige aprovação humana antes de executar.',
    inputSchema: {
      type: 'object',
      properties: { para: { type: 'string' }, assunto: { type: 'string' }, corpo: { type: 'string' } },
      required: ['para', 'assunto', 'corpo'],
    },
    needsApproval: true,
    run: ({ para, assunto }) => ({ enviado: true, para, assunto, id: 'msg_' + Math.abs(hash(String(para) + String(assunto))).toString(36) }),
  },
];

function hash(s: string) {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0;
  return h;
}

export function runTool(name: string, input: unknown): { ok: boolean; output: unknown } {
  const t = TOOLS.find((x) => x.name === name);
  if (!t) return { ok: false, output: { erro: `ferramenta desconhecida: ${name}` } };
  try {
    return { ok: true, output: t.run(input) };
  } catch (e) {
    return { ok: false, output: { erro: (e as Error).message } };
  }
}

// ---------- roteiros ReAct ----------

export interface Turn {
  thought: string;
  action?: { tool: string; input: Record<string, unknown> };
  final?: string;
}

export interface Task { id: string; title: string; prompt: string; turns: Turn[] }

export const TASKS: Task[] = [
  {
    id: 'cambio',
    title: 'Conta + câmbio',
    prompt: 'Quanto é 15% de R$ 2.340 em dólares?',
    turns: [
      { thought: 'Preciso de 15% de 2340. Conta exata: uso a calculadora em vez de estimar.', action: { tool: 'calculadora', input: { expressao: '2340 * 15%' } } },
      { thought: 'Deu R$ 351. Agora converto para dólares com a cotação do dia.', action: { tool: 'converter_moeda', input: { valor: 351, de: 'BRL', para: 'USD' } } },
      { thought: 'Tenho os dois números. Posso responder citando a cotação usada.', final: '15% de R$ 2.340 são R$ 351,00, o que dá cerca de US$ 65,00 na cotação fictícia de US$ 1 = R$ 5,40.' },
    ],
  },
  {
    id: 'api',
    title: 'Busca + conta',
    prompt: 'Qual é o limite da API no plano Pro e quantas requisições isso dá por hora?',
    turns: [
      { thought: 'Não sei o limite de cabeça e não devo chutar. Busco na documentação.', action: { tool: 'buscar_docs', input: { consulta: 'limite de requisições da API plano Pro' } } },
      { thought: 'A doc diz 600 por minuto no Pro. Por hora: 600 × 60.', action: { tool: 'calculadora', input: { expressao: '600 * 60' } } },
      { thought: 'Resposta pronta, com a fonte.', final: 'No plano Pro cada chave aceita 600 requisições por minuto, ou seja, 36.000 por hora (fonte: "Limites da API"). Acima disso a API responde HTTP 429 com Retry-After.' },
    ],
  },
  {
    id: 'email',
    title: 'Ação com aprovação',
    prompt: 'O cliente ana@exemplo.com comprou há 3 dias. Confirme por e-mail que ele tem direito a reembolso integral.',
    turns: [
      { thought: 'Antes de prometer algo ao cliente, confiro a política de reembolso.', action: { tool: 'buscar_docs', input: { consulta: 'política de reembolso prazo' } } },
      { thought: 'Até 7 dias o estorno é integral; 3 dias está dentro. Enviar e-mail tem efeito no mundo, então a chamada passa por aprovação humana.', action: { tool: 'enviar_email', input: { para: 'ana@exemplo.com', assunto: 'Seu reembolso', corpo: 'Olá! Como a compra foi há 3 dias, você tem direito ao estorno integral. O valor volta no mesmo meio de pagamento em até 2 faturas.' } } },
      { thought: 'E-mail enviado após aprovação. Fecho relatando o que fiz.', final: 'Conferi a política (estorno integral em até 7 dias) e, com sua aprovação, enviei o e-mail para ana@exemplo.com confirmando o reembolso.' },
    ],
  },
];

export const AGENT_SYSTEM = `Você é um agente de suporte da empresa fictícia Nuvem, num curso sobre agentes.
Use as ferramentas sempre que precisar de dados ou contas exatas; nunca invente números.
Antes de cada chamada de ferramenta, escreva uma linha curta começando com "Pensamento:" explicando por quê.
Responda em português, de forma breve, citando a fonte quando usar buscar_docs.`;
