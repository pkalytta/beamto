/** Zahlen in Fließtext: Ziffernfolgen (mit Vorzeichen und %) erscheinen in VT323 (STITCH.md 2.2). */
const NUMBER = /([+−-]?\d[\d.,]*(?:\s?%)?)/;

export function Digits({
  text,
  class: className = 'font-pc text-xl leading-4',
}: {
  text: string;
  class?: string;
}) {
  return (
    <>
      {text
        .split(NUMBER)
        .map((part, i) => (i % 2 === 1 ? <span class={className}>{part}</span> : part))}
    </>
  );
}
