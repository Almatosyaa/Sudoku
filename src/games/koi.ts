import { haptic } from '../haptic';
import { sfx } from '../audio';
// Мини-игра «Поймай карпа»: тапай по золотым карпам, не трогай чёрных.
import type { MiniGame } from './types';
import { best } from './best';

const TIME = 30, GOAL = 10, FISH = 6, SZ = 72; // SZ: размер клетки спрайта в px
export const koi: MiniGame = {
  id: 'koi',
  name: 'Поймай карпа',
  rules: `Лови золотых карпов, тапая по ним. Чёрные отнимают очко. Поймай ${GOAL} за ${TIME} секунд.`,
  endlessRules: 'Три жизни-сердечка. Тап по чёрному карпу забирает жизнь. Чем больше поймал, тем больше чёрных и тем быстрее они плавают.',
  start(root, done, endless = false) {
    root.innerHTML = endless
      ? `<div class="mg-bar"><span>Поймано <b id="kks">0</b> · рекорд <b id="kkb">${best('koi')}</b></span><span class="klives" id="kkl"><i></i><i></i><i></i></span></div><div class="pond" id="pond"></div>`
      : `<div class="mg-bar"><span>Поймано <b id="kks">0</b> / ${GOAL}</span><span id="kkt">${TIME}</span></div>
      <div class="mg-prog"><i id="kkp"></i></div><div class="pond" id="pond"></div>`;
    const pond = root.querySelector('#pond') as HTMLElement;
    let score = 0, left = TIME, over = false, raf = 0, lives = 3;
    // Сложность в бесконечном режиме растёт каждые 5 пойманных
    const lvl = () => (endless ? Math.floor(score / 5) : 0);
    // В бесконечном режиме все карпы заметно ускоряются с каждым уровнем, до ×3.5
    const fast = () => Math.min(3.5, 1 + lvl() * 0.25);
    type F = { el: HTMLElement; x: number; y: number; a: number; to: number; v: number; gold: boolean; turn: number };
    const fish: F[] = [];
    const W = () => pond.clientWidth, H = () => pond.clientHeight;

    const spawn = (f?: F) => {
      // Золотых всегда не меньше трёх, чтобы было кого ловить
      const golds = fish.filter(q => q.gold && q !== f).length;
      const gold = endless ? golds < 2 || Math.random() > Math.min(0.75, 0.3 + lvl() * 0.1) : golds < 3 || Math.random() < 0.6;
      const el = f?.el || document.createElement('button');
      el.className = 'koi ' + (gold ? 'gold' : 'dark');
      el.innerHTML = '<i class="spr"></i>'; haptic(el);
      el.setAttribute('aria-label', gold ? 'Золотой карп' : 'Чёрный карп');
      const a0 = Math.random() * Math.PI * 2;
      const n: F = { el, x: Math.random() * (W() - SZ), y: Math.random() * (H() - SZ), a: a0, to: a0, v: 0.6 + Math.random() * 0.9, gold, turn: 0 };
      el.style.setProperty('--d', (0.5 + Math.random() * 0.4).toFixed(2) + 's');
      el.animate([{ opacity: 0, filter: 'blur(3px)' }, { opacity: 1, filter: 'blur(0)' }], { duration: 600, easing: 'ease-out' });
      if (!f) { pond.appendChild(el); fish.push(n); } else Object.assign(f, n);
    };
    for (let i = 0; i < FISH; i++) spawn();

    pond.addEventListener('pointerdown', e => {
      const el = (e.target as HTMLElement).closest('.koi') as HTMLElement | null;
      if (!el || over) return;
      const f = fish.find(q => q.el === el)!;
      if (endless) {
        if (f.gold) score++;
        else {
          lives--;
          const ls = root.querySelectorAll('#kkl i');
          ls[lives]?.classList.add('x');
          pond.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(0)' }], { duration: 250 });
        }
        // Добавляем рыб по мере роста сложности, до 9
        if (f.gold && score % 8 === 0 && fish.length < 10) spawn();
      } else score = Math.max(0, score + (f.gold ? 1 : -1));
      if (f.gold) sfx('catch', score); else sfx('dark');
      el.classList.add(f.gold ? 'caught' : 'bad');
      // Круги на воде в месте касания
      const rect = pond.getBoundingClientRect();
      const rp = document.createElement('i'); rp.className = 'ripple' + (f.gold ? '' : ' dark');
      rp.style.left = e.clientX - rect.left + 'px'; rp.style.top = e.clientY - rect.top + 'px';
      pond.appendChild(rp); setTimeout(() => rp.remove(), 900);
      (root.querySelector('#kks') as HTMLElement).textContent = String(score);
      if (endless) (root.querySelector('#kkb') as HTMLElement).textContent = String(Math.max(best('koi'), score));
      else (root.querySelector('#kkp') as HTMLElement).style.width = Math.min(100, score / GOAL * 100) + '%';
      setTimeout(() => { el.classList.remove('caught', 'bad'); spawn(f); }, f.gold ? 450 : 300);
      if (!endless && score >= GOAL) finish(true);
      if (endless && lives <= 0) finish(false);
    });

    const step = () => {
      for (const f of fish) {
        if (--f.turn <= 0) { f.to = f.a + (Math.random() - 0.5) * 1.6; f.turn = 50 + Math.random() * 80; }
        f.a += (f.to - f.a) * 0.03; // плавный поворот
        const sp = f.v * 1.6 * fast(); f.x += Math.cos(f.a) * sp; f.y += Math.sin(f.a) * sp;
        if (f.x < 0 || f.x > W() - SZ) { f.a = f.to = Math.PI - f.a; f.x = Math.max(0, Math.min(W() - SZ, f.x)); }
        if (f.y < 0 || f.y > H() - SZ) { f.a = f.to = -f.a; f.y = Math.max(0, Math.min(H() - SZ, f.y)); }
        f.el.style.transform = `translate(${f.x}px,${f.y}px) rotate(${f.a + Math.PI / 2}rad)`; // спрайт нарисован головой вверх
      }
      if (!over) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);

    const timer = setInterval(() => {
      if (over || endless) return;
      left--; (root.querySelector('#kkt') as HTMLElement).textContent = String(left);
      if (left <= 0) finish(false);
    }, 1000);
    function finish(win: boolean) {
      if (over) return; over = true; clearInterval(timer); cancelAnimationFrame(raf);
      if (endless) {
        const old = best('koi'); best('koi', score);
        setTimeout(() => done(score > old, `Поймано: ${score}. ${score > old ? 'Новый рекорд!' : `Рекорд: ${old}`}`), 600);
      } else setTimeout(() => done(win), 400);
    }
    return () => { over = true; clearInterval(timer); cancelAnimationFrame(raf); };
  },
};
