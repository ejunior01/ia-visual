import { lazy, type ComponentType } from 'react';

/**
 * Figuras interativas embutidas no texto das aulas (bloco ```fig no markdown, ver Rich).
 * Carregam sob demanda, como os laboratórios: o arquivo de um grupo só baixa quando uma figura dele aparece.
 */
export interface FigProps { params?: Record<string, unknown> }
type FigModule = Record<string, ComponentType<FigProps>>;

const loaders = {
  arch: () => import('./arch') as unknown as Promise<FigModule>,
};
const fig = (file: keyof typeof loaders, name: string) => lazy(() => loaders[file]().then((m) => ({ default: m[name] })));

export const FIGS: Record<string, ComponentType<FigProps>> = {
  lookup: fig('arch', 'LookupFig'),
  unembed: fig('arch', 'UnembedFig'),
  permute: fig('arch', 'PermuteFig'),
  ropedecay: fig('arch', 'RopeDecayFig'),
  attnmath: fig('arch', 'AttnMathFig'),
  scale: fig('arch', 'ScaleFig'),
  quadratic: fig('arch', 'QuadraticFig'),
  prepost: fig('arch', 'PrePostFig'),
  norm: fig('arch', 'NormFig'),
  activations: fig('arch', 'ActivationsFig'),
  params: fig('arch', 'ParamsFig'),
  kvcalc: fig('arch', 'KvCalcFig'),
  gqa: fig('arch', 'GqaFig'),
  window: fig('arch', 'WindowFig'),
};

export function FigLoading() {
  return <div className="fig fig-loading" aria-busy="true">carregando a figura…</div>;
}
