// Transições curtas para alterações de conteúdo, inclusive cliques sucessivos.
const movimento = matchMedia('(prefers-reduced-motion: no-preference)');
const emCurso = new WeakMap<Element, Animation>();

export function animar(alvo: Element, inicio: string, duracao = 200, atraso = 0) {
  if (!movimento.matches || !alvo.animate) return;
  emCurso.get(alvo)?.cancel();
  const animacao = alvo.animate(
    [
      { transform: inicio, opacity: 0.25 },
      { transform: 'none', opacity: 1 },
    ],
    {
      easing: getComputedStyle(document.documentElement).getPropertyValue('--ease-out').trim() || 'ease-out',
      duration: duracao,
      delay: atraso,
      fill: 'backwards',
    },
  );
  emCurso.set(alvo, animacao);
}
