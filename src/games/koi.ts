// Мини-игра «Поймай карпа»: тапай по золотым карпам, не трогай чёрных.
import type { MiniGame } from './types';

const TIME = 30, GOAL = 10, FISH = 6;
const koiSvg = (body: string, spot: string) => `<svg viewBox="0 0 60 30"><defs><pattern id="sc" width="5" height="4" patternUnits="userSpaceOnUse"><path d="M0 4a2.5 2.5 0 0 1 5 0" fill="none" stroke="#6b3a00" stroke-width=".6" opacity=".55"/></pattern><radialGradient id="sh" cx="55%" cy="30%"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><ellipse cx="30" cy="20" rx="20" ry="6" fill="#000" opacity=".18"/><path d="M8 15c8-11 30-12 40 0-10 12-32 11-40 0z" fill="${body}" stroke="#15110e" stroke-width=".8"/><path d="M8 15c8-11 30-12 40 0-10 12-32 11-40 0z" fill="url(#sc)"/><path d="M8 15c8-11 30-12 40 0-10 12-32 11-40 0z" fill="url(#sh)"/>
<path d="M8 15L0 6l2 9-2 9z" fill="${body}" stroke="#15110e" stroke-width=".8" opacity=".9"/><ellipse cx="30" cy="12" rx="6" ry="3.5" fill="${spot}"/><circle cx="44" cy="13" r="1.6" fill="#15110e"/>
<path d="M26 22l-5 6M32 8l-4-6" stroke="#15110e" stroke-width="1.3"/></svg>`;

export const koi: MiniGame = {
  id: 'koi',
  name: 'Поймай карпа',
  rules: `Лови золотых карпов, тапая по ним. Чёрные отнимают очко. Поймай ${GOAL} за ${TIME} секунд.`,
  start(root, done) {
    root.innerHTML = `<div class="mg-bar"><span>Поймано <b id="kks">0</b> / ${GOAL}</span><span id="kkt">${TIME}</span></div>
      <div class="mg-prog"><i id="kkp"></i></div><div class="pond" id="pond"></div>`;
    const pond = root.querySelector('#pond') as HTMLElement;
    let score = 0, left = TIME, over = false, raf = 0;
    type F = { el: HTMLElement; x: number; y: number; a: number; to: number; v: number; gold: boolean; turn: number };
    const fish: F[] = [];
    const W = () => pond.clientWidth, H = () => pond.clientHeight;

    const spawn = (f?: F) => {
      // Золотых всегда не меньше трёх, чтобы было кого ловить
      const golds = fish.filter(q => q.gold && q !== f).length;
      const gold = golds < 3 || Math.random() < 0.6;
      const el = f?.el || document.createElement('button');
      el.className = 'koi ' + (gold ? 'gold' : 'dark');
      el.innerHTML = gold ? koiSvg('#e9b23a', '#fff4d6') : koiSvg('#231d19', '#5a5048');
      el.setAttribute('aria-label', gold ? 'Золотой карп' : 'Чёрный карп');
      const a0 = Math.random() * Math.PI * 2;
      const n: F = { el, x: Math.random() * (W() - 70), y: Math.random() * (H() - 35), a: a0, to: a0, v: 0.6 + Math.random() * 0.9, gold, turn: 0 };
      el.style.setProperty('--d', (0.5 + Math.random() * 0.4).toFixed(2) + 's');
      el.animate([{ opacity: 0, filter: 'blur(3px)' }, { opacity: 1, filter: 'blur(0)' }], { duration: 600, easing: 'ease-out' });
      if (!f) { pond.appendChild(el); fish.push(n); } else Object.assign(f, n);
    };
    for (let i = 0; i < FISH; i++) spawn();

    pond.addEventListener('pointerdown', e => {
      const el = (e.target as HTMLElement).closest('.koi') as HTMLElement | null;
      if (!el || over) return;
      const f = fish.find(q => q.el === el)!;
      score = Math.max(0, score + (f.gold ? 1 : -1));
      el.classList.add(f.gold ? 'caught' : 'bad');
      // Круги на воде в месте касания
      const rect = pond.getBoundingClientRect();
      const rp = document.createElement('i'); rp.className = 'ripple' + (f.gold ? '' : ' dark');
      rp.style.left = e.clientX - rect.left + 'px'; rp.style.top = e.clientY - rect.top + 'px';
      pond.appendChild(rp); setTimeout(() => rp.remove(), 900);
      (root.querySelector('#kks') as HTMLElement).textContent = String(score);
      (root.querySelector('#kkp') as HTMLElement).style.width = Math.min(100, score / GOAL * 100) + '%';
      setTimeout(() => { el.classList.remove('caught', 'bad'); spawn(f); }, f.gold ? 450 : 300);
      if (score >= GOAL) finish(true);
    });

    const step = () => {
      for (const f of fish) {
        if (--f.turn <= 0) { f.to = f.a + (Math.random() - 0.5) * 1.6; f.turn = 50 + Math.random() * 80; }
        f.a += (f.to - f.a) * 0.03; // плавный поворот
        f.x += Math.cos(f.a) * f.v * 1.6; f.y += Math.sin(f.a) * f.v * 1.6;
        if (f.x < 0 || f.x > W() - 70) { f.a = f.to = Math.PI - f.a; f.x = Math.max(0, Math.min(W() - 70, f.x)); }
        if (f.y < 0 || f.y > H() - 35) { f.a = f.to = -f.a; f.y = Math.max(0, Math.min(H() - 35, f.y)); }
        f.el.style.transform = `translate(${f.x}px,${f.y}px) rotate(${f.a}rad)`;
      }
      if (!over) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);

    const timer = setInterval(() => {
      if (over) return;
      left--; (root.querySelector('#kkt') as HTMLElement).textContent = String(left);
      if (left <= 0) finish(false);
    }, 1000);
    function finish(win: boolean) { if (over) return; over = true; clearInterval(timer); cancelAnimationFrame(raf); setTimeout(() => done(win), 400); }
    return () => { over = true; clearInterval(timer); cancelAnimationFrame(raf); };
  },
};
