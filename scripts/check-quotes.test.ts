import { collect, contains, fragments, isSourceQuote, normalize } from './check-quotes';

describe('checador de citações', () => {
  it('separa citações em inglês de trechos em português e exemplos', () => {
    expect(isSourceQuote('Each model has its own cache.')).toBe(true);
    expect(isSourceQuote('como peço meu dinheiro de volta')).toBe(false);
    expect(isSourceQuote('Bash(npm run lint)')).toBe(false);
    expect(isSourceQuote('Summarize this project')).toBe(false);
  });

  it('normaliza markdown, HTML e aspas curvas', () => {
    expect(normalize('Run `npm test` <b>before</b> committing')).toBe('run npm test before committing');
    expect(normalize('Claude’s [docs](https://x) &amp; more')).toBe("claude's docs & more");
  });

  it('respeita cortes editoriais entre colchetes, na ordem', () => {
    expect(fragments('often [...] minimal manual code review')).toEqual(['often', 'minimal manual code review']);
    const page = normalize('Teams often rely on minimal manual code review.');
    expect(contains(page, 'often [...] minimal manual code review')).toBe(true);
    expect(contains(page, 'minimal manual code review [...] teams often')).toBe(false);
  });

  it('encontra citações no curso, cada uma com aula e fontes', () => {
    const found = collect();
    expect(found.length).toBeGreaterThan(50);
    for (const f of found) expect(f.refs.length).toBeGreaterThan(0);
  });
});
