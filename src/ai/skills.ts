/**
 * Agent Skills: validador de SKILL.md seguindo a especificação (agentskills.io/specification)
 * e um catálogo de exemplo para ver a divulgação progressiva (metadados → corpo → recursos).
 */
import { approxTokens, terms } from './text';

export interface Issue { level: 'erro' | 'aviso'; field: string; message: string }

export interface ParsedSkill { meta: Record<string, unknown>; body: string; hasFrontmatter: boolean }

/** YAML mínimo: chave: valor, e mapas aninhados com dois espaços (para metadata). */
export function parseSkill(text: string): ParsedSkill {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(text.trimStart());
  if (!m) return { meta: {}, body: text, hasFrontmatter: false };
  const meta: Record<string, unknown> = {};
  let current: Record<string, string> | null = null;
  for (const raw of m[1].split(/\r?\n/)) {
    if (!raw.trim() || raw.trim().startsWith('#')) continue;
    const nested = /^\s{2,}([\w-]+):\s*(.*)$/.exec(raw);
    if (nested && current) {
      current[nested[1]] = unquote(nested[2]);
      continue;
    }
    const kv = /^([\w-]+):\s*(.*)$/.exec(raw);
    if (!kv) continue;
    if (kv[2] === '') {
      current = {};
      meta[kv[1]] = current;
    } else {
      current = null;
      meta[kv[1]] = unquote(kv[2]);
    }
  }
  return { meta, body: m[2], hasFrontmatter: true };
}

const unquote = (s: string) => s.trim().replace(/^(['"])(.*)\1$/, '$2');

const KNOWN = new Set(['name', 'description', 'license', 'compatibility', 'metadata', 'allowed-tools']);

export function validateSkill(dirName: string, text: string): Issue[] {
  const issues: Issue[] = [];
  const { meta, body, hasFrontmatter } = parseSkill(text);
  if (!hasFrontmatter) return [{ level: 'erro', field: 'frontmatter', message: 'O SKILL.md precisa começar com um bloco YAML entre linhas "---".' }];
  const name = typeof meta.name === 'string' ? meta.name : '';
  if (!name) issues.push({ level: 'erro', field: 'name', message: 'Campo obrigatório "name" ausente.' });
  else {
    if (name.length > 64) issues.push({ level: 'erro', field: 'name', message: `Máximo de 64 caracteres (tem ${name.length}).` });
    if (!/^[a-z0-9-]+$/.test(name)) issues.push({ level: 'erro', field: 'name', message: 'Só letras minúsculas sem acento, dígitos e hífens.' });
    if (/^-|-$/.test(name)) issues.push({ level: 'erro', field: 'name', message: 'Não pode começar nem terminar com hífen.' });
    if (name.includes('--')) issues.push({ level: 'erro', field: 'name', message: 'Não pode ter hífens consecutivos.' });
    if (dirName && name !== dirName) issues.push({ level: 'erro', field: 'name', message: `Deve ser igual ao nome da pasta ("${dirName}").` });
  }
  const desc = typeof meta.description === 'string' ? meta.description : '';
  if (!desc) issues.push({ level: 'erro', field: 'description', message: 'Campo obrigatório "description" ausente.' });
  else {
    if (desc.length > 1024) issues.push({ level: 'erro', field: 'description', message: `Máximo de 1024 caracteres (tem ${desc.length}).` });
    if (desc.length < 40) issues.push({ level: 'aviso', field: 'description', message: 'Descrição curta demais: diga o que a skill faz e quando usar, com palavras que o usuário usaria.' });
    if (!/\b(use|usar|quando|sempre que)\b/i.test(desc)) issues.push({ level: 'aviso', field: 'description', message: 'Diga QUANDO usar ("Use quando…"): é só isso que o agente lê antes de decidir ativar.' });
  }
  if (typeof meta.compatibility === 'string' && meta.compatibility.length > 500) issues.push({ level: 'erro', field: 'compatibility', message: 'Máximo de 500 caracteres.' });
  if (meta.metadata !== undefined && typeof meta.metadata !== 'object') issues.push({ level: 'erro', field: 'metadata', message: 'metadata deve ser um mapa chave → valor.' });
  for (const k of Object.keys(meta)) if (!KNOWN.has(k)) issues.push({ level: 'aviso', field: k, message: `Campo "${k}" não está na especificação; ponha dados extras dentro de metadata.` });
  const lines = body.split('\n').length;
  if (lines > 500) issues.push({ level: 'aviso', field: 'corpo', message: `Corpo com ${lines} linhas: mantenha abaixo de 500 e mova o detalhe para references/.` });
  if (approxTokens(body) > 5000) issues.push({ level: 'aviso', field: 'corpo', message: 'Corpo acima de ~5000 tokens: tudo isso entra no contexto quando a skill ativa.' });
  if (!body.trim()) issues.push({ level: 'aviso', field: 'corpo', message: 'Corpo vazio: escreva as instruções que o agente segue depois de ativar.' });
  return issues;
}

// ---------- catálogo para a divulgação progressiva ----------

export interface CatalogSkill {
  name: string;
  description: string;
  body: number; // tokens do SKILL.md (corpo)
  resources: { path: string; tokens: number; when: string[] }[];
}

export const CATALOG: CatalogSkill[] = [
  {
    name: 'migracao-efcore',
    description: 'Gera e revisa migrações do Entity Framework Core com segurança (sem perda de dados). Use quando o usuário falar em migration, EF Core, schema do banco, coluna nova ou renomear tabela.',
    body: 2100,
    resources: [
      { path: 'references/renomear-sem-perda.md', tokens: 1400, when: ['renomear', 'rename', 'tabela', 'coluna'] },
      { path: 'scripts/checar-migracao.ps1', tokens: 0, when: ['revisar', 'checar', 'validar'] },
    ],
  },
  {
    name: 'relatorio-incidente',
    description: 'Escreve postmortems sem culpados no formato da equipe: linha do tempo, impacto, causa raiz e ações. Use quando pedirem postmortem, relatório de incidente ou análise de queda.',
    body: 1600,
    resources: [{ path: 'assets/modelo-postmortem.md', tokens: 700, when: ['postmortem', 'relatorio', 'incidente'] }],
  },
  {
    name: 'planilha-financeira',
    description: 'Cria e audita planilhas financeiras (DRE, fluxo de caixa) com fórmulas e checagens. Use quando o pedido envolver xlsx, DRE, fluxo de caixa ou projeção de receita.',
    body: 2600,
    resources: [
      { path: 'references/formulas.md', tokens: 2200, when: ['formula', 'formulas', 'dre'] },
      { path: 'scripts/recalcular.py', tokens: 0, when: ['recalcular', 'auditar', 'checar'] },
    ],
  },
  {
    name: 'guia-de-estilo',
    description: 'Aplica o guia de escrita da documentação: voz ativa, frases curtas, termos do glossário. Use ao escrever ou revisar docs, READMEs e notas de versão.',
    body: 1200,
    resources: [{ path: 'references/glossario.md', tokens: 1800, when: ['termo', 'termos', 'glossario'] }],
  },
];

export const META_TOKENS = (s: CatalogSkill) => approxTokens(s.name + s.description) + 8;

/** Escore de ativação: palavras da descrição que aparecem no pedido (o que um modelo faria "lendo" a descrição). */
export function matchSkills(query: string) {
  const q = new Set(terms(query));
  return CATALOG.map((s) => {
    const words = new Set(terms(s.description));
    const hits = [...q].filter((w) => words.has(w) || [...words].some((d) => d.length > 4 && (d.startsWith(w) || w.startsWith(d))));
    return { skill: s, score: hits.length, hits };
  }).sort((a, b) => b.score - a.score);
}

export function resourcesFor(s: CatalogSkill, query: string) {
  const q = terms(query);
  return s.resources.filter((r) => r.when.some((w) => q.some((t) => t.startsWith(w) || w.startsWith(t))));
}

export const SKILL_TEMPLATE = `---
name: revisao-de-pr
description: Revisa pull requests de C# e React procurando bugs, falhas de segurança e testes faltando. Use quando o usuário pedir revisão de PR, code review ou "dá uma olhada nesse diff".
license: MIT
metadata:
  autor: equipe-plataforma
  versao: "1.0"
---

# Revisão de PR

## Quando usar
Diffs de C# (.NET) ou React/TypeScript que o usuário quer revisar.

## Passos
1. Leia o diff inteiro antes de comentar.
2. Rode \`scripts/rodar-testes.sh\` e anote o que falhou.
3. Procure, nesta ordem: bugs de lógica, segurança (injeção, segredos), testes faltando.
4. Para padrões da equipe, consulte [references/padroes.md](references/padroes.md).

## Armadilhas
- \`async void\` só em handlers de evento.
- Em React, efeito sem array de dependências roda a cada render.
`;
