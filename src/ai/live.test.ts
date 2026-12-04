import { judgePrompt, parseVerdicts, ragPrompt } from './live';

describe('prompts ao vivo', () => {
  it('RAG: documentos em tags antes da pergunta, com instrução de citar e de admitir que não sabe', () => {
    const p = ragPrompt('Qual o prazo de troca?', [{ title: 'Trocas', text: 'Até 30 dias.' }]);
    expect(p.indexOf('<documento')).toBeLessThan(p.indexOf('Pergunta:'));
    expect(p).toContain('titulo="Trocas"');
    expect(p).toContain('não respondem a isso');
    expect(ragPrompt('x', [])).toContain('nenhum documento recuperado');
  });

  it('juiz: rubrica, as duas saídas e vereditos legíveis por código', () => {
    const p = judgePrompt({ input: 'Erro 500', expected: 'bug', outputs: [{ label: 'v1', text: '{"categoria":"bug"}' }, { label: 'v2', text: 'x' }] });
    expect(p).toContain('<saida versao="v1">');
    expect(p).toContain('<saida versao="v2">');
    expect(parseVerdicts('<veredito versao="v1">aprova</veredito> ... <veredito versao="v2"> reprova </veredito>')).toEqual({ v1: true, v2: false });
  });
});
