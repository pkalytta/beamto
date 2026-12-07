/**
 * Fiktives Wappen: Schild in stilisiertem Schwarz-Rot-Gold, darauf ein Aktenordner mit brennendem Geldschein.
 * Bewusst kein Bundesadler und keine Bundesflagge (siehe GDD 1, Satire-Regeln).
 */
export function CoatOfArms({ class: className }: { class?: string }) {
  return (
    <svg class={className} viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="1" y="1" width="14" height="1" fill="#2B2420" />
      <rect x="1" y="2" width="14" height="1" fill="#2B2420" />
      <rect x="1" y="3" width="14" height="1" fill="#2B2420" />
      <rect x="1" y="4" width="14" height="1" fill="#2B2420" />
      <rect x="1" y="5" width="14" height="1" fill="#2B2420" />
      <rect x="1" y="6" width="14" height="1" fill="#2B2420" />
      <rect x="1" y="7" width="14" height="1" fill="#2B2420" />
      <rect x="1" y="8" width="14" height="1" fill="#2B2420" />
      <rect x="1" y="9" width="14" height="1" fill="#2B2420" />
      <rect x="2" y="10" width="12" height="1" fill="#2B2420" />
      <rect x="2" y="11" width="12" height="1" fill="#2B2420" />
      <rect x="3" y="12" width="10" height="1" fill="#2B2420" />
      <rect x="4" y="13" width="8" height="1" fill="#2B2420" />
      <rect x="6" y="14" width="4" height="1" fill="#2B2420" />
      <rect x="1" y="0" width="14" height="1" fill="#2B2420" />
      <rect x="6" y="15" width="4" height="1" fill="#2B2420" />
      <rect x="2" y="1" width="12" height="1" fill="#1E1A18" />
      <rect x="2" y="2" width="12" height="1" fill="#1E1A18" />
      <rect x="2" y="3" width="12" height="1" fill="#1E1A18" />
      <rect x="2" y="4" width="12" height="1" fill="#1E1A18" />
      <rect x="2" y="5" width="12" height="1" fill="#B8322A" />
      <rect x="2" y="6" width="12" height="1" fill="#B8322A" />
      <rect x="2" y="7" width="12" height="1" fill="#B8322A" />
      <rect x="2" y="8" width="12" height="1" fill="#B8322A" />
      <rect x="2" y="9" width="12" height="1" fill="#B8322A" />
      <rect x="3" y="10" width="10" height="1" fill="#E8B53A" />
      <rect x="3" y="11" width="10" height="1" fill="#E8B53A" />
      <rect x="4" y="12" width="8" height="1" fill="#E8B53A" />
      <rect x="5" y="13" width="6" height="1" fill="#E8B53A" />
      <rect x="7" y="14" width="2" height="1" fill="#E8B53A" />
      <rect x="5" y="6" width="6" height="5" fill="#F3EBD8" />
      <rect x="5" y="6" width="2" height="5" fill="#3F6B4F" />
      <rect x="7" y="8" width="4" height="3" fill="#7FAF5A" />
      <rect x="8" y="9" width="2" height="1" fill="#2F7A44" />
      <rect x="8" y="2" width="2" height="2" fill="#F07A22" />
      <rect x="7" y="4" width="4" height="2" fill="#F07A22" />
      <rect x="8" y="5" width="2" height="2" fill="#FFCF3F" />
    </svg>
  );
}

/** Personalakte: beiger Aktendeckel mit rotem Reiter und Etikett. */
export function FolderIcon({ class: className }: { class?: string }) {
  return (
    <svg class={className} viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="1" y="2" width="6" height="2" fill="#2B2420" />
      <rect x="2" y="3" width="4" height="1" fill="#B8322A" />
      <rect x="1" y="4" width="14" height="11" fill="#2B2420" />
      <rect x="2" y="5" width="12" height="9" fill="#D9C49A" />
      <rect x="4" y="7" width="8" height="3" fill="#F3EBD8" />
      <rect x="5" y="8" width="6" height="1" fill="#24408E" />
      <rect x="2" y="12" width="12" height="1" fill="#CDBF9F" />
    </svg>
  );
}
