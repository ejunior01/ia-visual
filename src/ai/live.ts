/**
 * Prompts dos laboratórios que chamam o Claude ao vivo (quando o curso roda num visualizador do Claude).
 * Os textos são exemplos nossos e seguem o que as aulas ensinam: documentos em tags XML antes da pergunta,
 * resposta só com base nos documentos e citação da fonte (aulas de prompt e de RAG); juiz com rubrica,
 * raciocínio antes do veredito e saída em tags fáceis de ler por código (aulas de raciocínio e de evals).
 */

export interface LiveDoc { title: string; text: string }

export function ragPrompt(question: string, docs: LiveDoc[]): string {
  const ctx = docs.map((d, i) => `<documento indice="${i + 1}" titulo="${d.title}">\n${d.text}\n</documento>`).join('\n');
  return [
    '<documentos>',
    ctx || '(nenhum documento recuperado)',
    '</documentos>',
    '',
    `Pergunta: ${question}`,
    '',
    'Responda em português, em até três frases, usando só o que está nos documentos acima.',
    'Cite o título do documento que sustenta a resposta, entre colchetes.',
    'Se os documentos não trazem a resposta, diga exatamente: "Os documentos recuperados não respondem a isso."',
  ].join('\n');
}

export interface JudgeCase { input: string; expected: string; outputs: { label: string; text: string }[] }

export function judgePrompt(c: JudgeCase): string {
  return [
    'Você avalia um classificador de tickets de suporte. As categorias válidas são: cobranca, acesso, cancelamento, bug, vendas, outros.',
    '',
    'Rubrica:',
    '1. A categoria da saída é a categoria esperada? (a forma de escrever não importa, o sentido sim)',
    '2. A saída é um JSON válido com os campos "categoria" e "urgencia"?',
    '',
    `<ticket>${c.input}</ticket>`,
    `<categoria_esperada>${c.expected}</categoria_esperada>`,
    ...c.outputs.map((o) => `<saida versao="${o.label}">${o.text}</saida>`),
    '',
    'Para cada versão, explique em uma frase dentro de <raciocinio versao="..."> e depois dê o veredito em <veredito versao="...">aprova</veredito> ou <veredito versao="...">reprova</veredito>.',
    'Aprove só se os dois itens da rubrica forem atendidos.',
  ].join('\n');
}

/** Lê os vereditos do texto do juiz: { v1: true, v2: false }. */
export function parseVerdicts(text: string): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  for (const m of text.matchAll(/<veredito versao="([^"]+)">\s*(aprova|reprova)\s*<\/veredito>/gi)) out[m[1]] = m[2].toLowerCase() === 'aprova';
  return out;
}
