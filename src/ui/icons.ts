// 선으로 그린 작은 그림. 글자색을 따라간다
const ICONS = {
  pause: ['M8 5v14', 'M16 5v14'],
  play: ['M7 5l12 7-12 7z'],
  fast: ['M3 5l9 7-9 7z', 'M12 5l9 7-9 7z'],
  bed: ['M3 18V8', 'M3 14h18v4', 'M21 18v-4', 'M6 11h5v3'],
  table: ['M3 9h18', 'M6 9v10', 'M18 9v10'],
  seat: ['M7 3v18', 'M7 12h10v9', 'M17 12V3'],
  kitchen: ['M4 10h16l-2 9H6z', 'M9 6c0-2 2-2 2-3', 'M14 6c0-2 2-2 2-3'],
  light: ['M9 18h6', 'M10 21h4', 'M12 3a6 6 0 0 0-3 11v2h6v-2a6 6 0 0 0-3-11z'],
  store: ['M4 4h16v16H4z', 'M4 12h16', 'M10 8h4', 'M10 16h4'],
  wall: ['M4 4h16v12H4z', 'M8 20h8', 'M12 16v4'],
  rug: ['M3 8l9-4 9 4-9 4z', 'M3 8v6l9 4 9-4V8'],
  deco: ['M12 13v8', 'M8 21h8', 'M12 13a4 4 0 1 0 0-8 4 4 0 0 0 0 8z'],
  paint: ['M4 4h12v6H4z', 'M16 7h3v5h-7v3', 'M11 15h2v6h-2z'],
  floor: ['M3 12l9-5 9 5-9 5z', 'M7.5 9.5l9 5', 'M16.5 9.5l-9 5'],
  turn: ['M4 12a8 8 0 1 0 3-6.2', 'M4 4v4h4'],
  trash: ['M4 7h16', 'M9 7V4h6v3', 'M6 7l1 13h10l1-13'],
  grid: ['M4 4h7v7H4z', 'M13 4h7v7h-7z', 'M4 13h7v7H4z', 'M13 13h7v7h-7z'],
  lock: ['M5 11h14v9H5z', 'M8 11V8a4 4 0 0 1 8 0v3'],
  check: ['M5 12l5 5 9-10'],
} as const;
export type Icon = keyof typeof ICONS;

const NS = 'http://www.w3.org/2000/svg';
const FILLED: Icon[] = ['play', 'fast'];
export function icon(name: Icon, size = 20): SVGSVGElement {
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('width', String(size));
  s.setAttribute('height', String(size));
  s.setAttribute('aria-hidden', 'true');
  s.setAttribute('class', FILLED.includes(name) ? 'icon fill' : 'icon');
  for (const d of ICONS[name]) {
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', d);
    s.append(p);
  }
  return s;
}
