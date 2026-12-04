import { approvalReply, code, send, START_HISTORY, type Cfg, type Msg } from './meai';

const run = (pipeline: Cfg['pipeline'], approval = false, cache = new Map<string, Msg[]>()) => send({ pipeline, approval }, START_HISTORY, cache);

describe('pipeline de IChatClient', () => {
  it('sem UseFunctionInvocation, o pedido de função volta para quem chamou', () => {
    const r = run([]);
    expect(r.unhandledCall).toBe(true);
    expect(r.answered).toBe(false);
    expect(r.modelCalls).toBe(1);
  });

  it('com UseFunctionInvocation, a função roda e o modelo é chamado de novo', () => {
    const r = run(['fn']);
    expect(r.answered).toBe(true);
    expect(r.modelCalls).toBe(2);
    expect(r.toolCalls).toBe(1);
  });

  it('a primeira camada adicionada é a mais externa: telemetria por fora vê uma chamada, por dentro vê cada ida ao modelo', () => {
    expect(run(['otel', 'fn']).spans).toBe(1);
    expect(run(['fn', 'otel']).spans).toBe(2);
  });

  it('cache por fora do laço de funções: a pergunta repetida não chama modelo nem ferramenta', () => {
    const cache = new Map<string, Msg[]>();
    run(['cache', 'fn'], false, cache);
    const again = run(['cache', 'fn'], false, cache);
    expect(again).toMatchObject({ answered: true, modelCalls: 0, toolCalls: 0, cacheHits: 1 });
  });

  it('cache por dentro do laço: o modelo sai do cache, mas a ferramenta roda de novo', () => {
    const cache = new Map<string, Msg[]>();
    run(['fn', 'cache'], false, cache);
    const again = run(['fn', 'cache'], false, cache);
    expect(again).toMatchObject({ answered: true, modelCalls: 0, toolCalls: 1, cacheHits: 2 });
  });

  it('ferramenta com aprovação: volta um pedido; aprovado, a função roda e vem a resposta', () => {
    const first = run(['fn'], true);
    expect(first.approvalPending).toBe(true);
    expect(first.toolCalls).toBe(0);
    const ok = send({ pipeline: ['fn'], approval: true }, approvalReply(START_HISTORY, first.response, true), new Map());
    expect(ok).toMatchObject({ answered: true, toolCalls: 1, modelCalls: 1 });
    const no = send({ pipeline: ['fn'], approval: true }, approvalReply(START_HISTORY, first.response, false), new Map());
    expect(no.answered).toBe(true);
    expect(no.toolCalls).toBe(0);
  });

  it('o código mostra as chamadas Use* na ordem montada', () => {
    const c = code({ pipeline: ['cache', 'fn', 'otel'], approval: true });
    expect(c.indexOf('UseDistributedCache')).toBeLessThan(c.indexOf('UseFunctionInvocation'));
    expect(c).toContain('ApprovalRequiredAIFunction');
  });
});
