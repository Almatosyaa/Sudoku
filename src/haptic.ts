// Тактильный щелчок на iPhone: Safari щёлкает, когда пользователь нажимает
// на переключатель <input type="checkbox" switch>. Кладём невидимый label
// с таким переключателем поверх элемента, и каждое касание даёт щелчок.
const ios = typeof navigator !== 'undefined' &&
  (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

let ok: boolean | null = null;
function supported() {
  if (ok === null) {
    const t = document.createElement('input'); t.type = 'checkbox'; t.setAttribute('switch', '');
    ok = ios && (t as any).switch === true;
  }
  return ok;
}

export function haptic(el: HTMLElement) {
  if (!supported() || el.querySelector(':scope > .hpt')) return;
  const lb = document.createElement('label'); lb.className = 'hpt'; lb.setAttribute('aria-hidden', 'true');
  const sw = document.createElement('input'); sw.type = 'checkbox'; sw.setAttribute('switch', ''); sw.tabIndex = -1;
  sw.addEventListener('click', e => e.stopPropagation());
  lb.appendChild(sw); el.appendChild(lb);
}
