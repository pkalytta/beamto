/** Fiktives Wappen: brennender Geldschein auf einem Aktenordner (aus dem Stitch-Entwurf). */
export function CoatOfArms({ class: className }: { class?: string }) {
  return (
    <svg class={className} viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="2" y="3" width="12" height="11" fill="#F3EBD8" />
      <rect x="2" y="3" width="3" height="11" fill="#3F6B4F" />
      <rect x="6" y="7" width="7" height="5" fill="#7FAF5A" />
      <rect x="8" y="8" width="3" height="3" fill="#2F7A44" />
      <rect x="8" y="2" width="2" height="2" fill="#F07A22" />
      <rect x="7" y="4" width="4" height="3" fill="#F07A22" />
      <rect x="8" y="5" width="2" height="2" fill="#FFCF3F" />
    </svg>
  );
}
