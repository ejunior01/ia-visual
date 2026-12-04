/** Validador mínimo de JSON Schema (type, properties, required, enum, items, minimum/maximum) e linter de ferramentas. */

export interface SchemaError { path: string; message: string }

export function validate(value: unknown, schema: any, path = '$'): SchemaError[] {
  const errs: SchemaError[] = [];
  if (!schema || typeof schema !== 'object') return errs;
  const t = schema.type;
  const typeOf = (v: unknown) => (Array.isArray(v) ? 'array' : v === null ? 'null' : Number.isInteger(v) ? 'integer' : typeof v);
  if (t) {
    const actual = typeOf(value);
    const ok = t === actual || (t === 'number' && actual === 'integer');
    if (!ok) return [{ path, message: `esperava ${t}, veio ${actual}` }];
  }
  if (schema.enum && !schema.enum.includes(value)) errs.push({ path, message: `valor fora do enum (${schema.enum.join(', ')})` });
  if (typeof value === 'number') {
    if (schema.minimum !== undefined && value < schema.minimum) errs.push({ path, message: `menor que ${schema.minimum}` });
    if (schema.maximum !== undefined && value > schema.maximum) errs.push({ path, message: `maior que ${schema.maximum}` });
  }
  if (t === 'object' && value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    for (const r of schema.required ?? []) if (!(r in obj)) errs.push({ path: `${path}.${r}`, message: 'campo obrigatório ausente' });
    for (const [k, sub] of Object.entries(schema.properties ?? {})) if (k in obj) errs.push(...validate(obj[k], sub, `${path}.${k}`));
    if (schema.additionalProperties === false)
      for (const k of Object.keys(obj)) if (!(k in (schema.properties ?? {}))) errs.push({ path: `${path}.${k}`, message: 'campo não previsto no schema' });
  }
  if (t === 'array' && Array.isArray(value) && schema.items) value.forEach((v, i) => errs.push(...validate(v, schema.items, `${path}[${i}]`)));
  return errs;
}

export interface Lint { level: 'erro' | 'aviso' | 'ok'; message: string }

/** Boas práticas para definir uma ferramenta (formato da Messages API: name, description, input_schema). */
export function lintTool(def: any): { items: Lint[]; score: number } {
  const items: Lint[] = [];
  let score = 100;
  const bad = (m: string, cost: number) => { items.push({ level: 'erro', message: m }); score -= cost; };
  const warn = (m: string, cost: number) => { items.push({ level: 'aviso', message: m }); score -= cost; };
  const good = (m: string) => items.push({ level: 'ok', message: m });
  if (!def || typeof def !== 'object') return { items: [{ level: 'erro', message: 'Não é um objeto JSON.' }], score: 0 };
  const name = def.name;
  if (typeof name !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(name)) bad('name: 1 a 64 caracteres, só letras, dígitos, _ e -.', 30);
  else if (/^(run|do|exec|tool|api|func|helper|util)\d*$/i.test(name) || name.length < 4) warn(`name "${name}" é genérico: o modelo escolhe pelo nome, seja específico (ex.: buscar_pedido).`, 10);
  else good(`name "${name}" é específico.`);
  const d = typeof def.description === 'string' ? def.description : '';
  if (!d) bad('description ausente: é o que o modelo lê para decidir quando usar.', 30);
  else {
    if (d.length < 80) warn('description curta: diga o que faz, quando usar, quando NÃO usar e o que devolve.', 15);
    else good('description detalhada.');
    if (!/quando|use |não use|evite|retorna|devolve/i.test(d)) warn('description não diz quando usar nem o que devolve.', 10);
  }
  const s = def.input_schema;
  if (!s || s.type !== 'object') bad('input_schema precisa ser um JSON Schema com "type": "object".', 25);
  else {
    const props = Object.entries<any>(s.properties ?? {});
    if (!props.length) warn('input_schema sem properties.', 5);
    for (const [k, p] of props) {
      if (!p?.type) bad(`propriedade "${k}" sem type.`, 10);
      if (!p?.description && !p?.enum) warn(`propriedade "${k}" sem description: dê formato e exemplo (ex.: "AAAA-MM-DD").`, 5);
    }
    for (const r of s.required ?? []) if (!(r in (s.properties ?? {}))) bad(`required cita "${r}", que não existe em properties.`, 10);
    if (!(s.required ?? []).length && props.length) warn('nenhum campo required: o modelo pode chamar sem os dados essenciais.', 5);
    if (props.some(([, p]) => p?.type === 'string' && /status|tipo|categoria|moeda|unidade/i.test(String(p.description ?? '')) && !p.enum)) warn('campo de conjunto fechado sem enum: liste os valores aceitos.', 5);
    if (props.length && props.every(([, p]) => p?.type && (p.description || p.enum))) good('todas as propriedades têm tipo e descrição.');
  }
  return { items, score: Math.max(0, score) };
}
