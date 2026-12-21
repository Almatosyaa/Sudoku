import { sfx } from '../audio';
// Мини-игра «Найди пару»: 8 пар карточек с едой, всё найти за TIME секунд.
import type { MiniGame } from './types';
import { best } from './best';

const TIME = 60;
// Рисунки на карточках: еда Алмата (суши, помидор, лазанья, пицца, рамен, плов, пюре с котлетами, стейк)
const ICONS = [...Array(8).keys()];
const face = (k: number) => `<img src="food-${k}.webp" alt="" draggable="false">`;

export const memory: MiniGame = {
  id: 'memory',
  name: 'Найди пару',
  rules: `Переворачивай карточки и находи одинаковые. Найди все 8 пар за ${TIME} секунд. Три сердечка: сгорают, если ошибся с карточкой, которую уже видел.`,
  endlessRules: 'Без таймера: нашёл все пары, карточки перемешиваются, и начинается новый раунд. Три сердечка: сгорают, если ошибся с карточкой, которую уже видел.',
  start(root, done, endless = false) {
    const deck = [...ICONS.keys(), ...ICONS.keys()];
    const shuffle = () => { for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; } };
    shuffle();
    let open: number[] = [], found = 0, left = TIME, over = false, lock = false, round = 1, lives = 3;
    const seen = new Set<number>(), old = best('memory');
    const hearts = '<span class="klives" id="mml"><i></i><i></i><i></i></span>';

    root.innerHTML = `<div class="mg-bar">${endless ? `<span>Раунд <b id="mmr">1</b> · рекорд <b id="mmb">${old}</b></span>${hearts}` : `<span>Пары <b id="mms">0</b> / 8</span>${hearts}<span id="mmt">${TIME}</span>`}</div>
      <div class="mg-prog"><i id="mmp"></i></div>
      <div class="mem">${deck.map((k, i) => `<button class="mc" data-i="${i}" aria-label="Карточка"><span class="back"></span><span class="face">${face(k)}</span></button>`).join('')}</div>`;
    const cards = [...root.querySelectorAll<HTMLElement>('.mc')];

    root.querySelector('.mem')!.addEventListener('click', e => {
      const c = (e.target as HTMLElement).closest('.mc') as HTMLElement | null;
      if (!c || over || lock) return;
      const i = +c.dataset.i!;
      if (c.classList.contains('up') || c.classList.contains('ok')) return;
      c.classList.add('up'); open.push(i); sfx('flip');
      if (open.length < 2) return;
      const [a, b] = open; open = [];
      // Ошибка памяти: пара первой карточки уже открывалась, или вторая карточка уже была видна
      const partner = (k: number) => deck.findIndex((v, q) => v === deck[k] && q !== k);
      const knew = seen.has(partner(a)) || seen.has(b);
      seen.add(a); seen.add(b);
      if (deck[a] === deck[b]) {
        cards[a].classList.add('ok'); cards[b].classList.add('ok'); found++; setTimeout(() => sfx('pair'), 150);
        for (const k of [a, b]) cards[k].animate([{ transform: 'scale(1)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }], { duration: 420, delay: 300, easing: 'ease-out' });
        const ms = root.querySelector('#mms'); if (ms) ms.textContent = String(found);
        (root.querySelector('#mmp') as HTMLElement).style.width = found / 8 * 100 + '%';
        if (found === 8) { if (endless) nextRound(); else finish(true); }
      } else {
        lock = true;
        if (knew) setTimeout(loseLife, 380); else setTimeout(() => sfx('nope'), 380);
        setTimeout(() => { for (const k of [a, b]) cards[k].animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(0)' }], { duration: 260 }); }, 380);
        setTimeout(() => { cards[a].classList.remove('up'); cards[b].classList.remove('up'); lock = false; }, 950);
      }
    });

    function loseLife() {
      if (over) return;
      lives--; sfx('mistake');
      const h = root.querySelectorAll('#mml i')[lives] as HTMLElement | undefined;
      h?.classList.add('x'); h?.animate([{ transform: 'scale(1.5)' }, { transform: 'scale(1)' }], { duration: 400, easing: 'ease-out' });
      if (lives <= 0) {
        if (endless) {
          over = true; clearInterval(timer); const r = round - 1;
          setTimeout(() => done(r > old, `Пройдено раундов: ${r}. ${r > old ? 'Новый рекорд!' : `Рекорд: ${old}`}`), 900);
        } else finish(false);
      }
    }

    // Новый раунд: карточки закрываются, тасуются и раздаются заново
    function nextRound() {
      lock = true; setTimeout(() => sfx('round'), 300);
      best('memory', round);
      setTimeout(() => {
        cards.forEach(c => c.classList.remove('up', 'ok'));
        setTimeout(() => {
          shuffle();
          cards.forEach((c, i) => {
            c.querySelector('.face')!.innerHTML = face(deck[i]);
            c.animate([{ transform: 'scale(1)' }, { transform: `translate(${(Math.random() - .5) * 60}px,${(Math.random() - .5) * 60}px) scale(.6) rotate(${(Math.random() - .5) * 40}deg)` }, { transform: 'scale(1)' }], { duration: 700, delay: i * 25, easing: 'ease-in-out' });
          });
          found = 0; round++;
          const ms = root.querySelector('#mms'); if (ms) ms.textContent = '0';
          seen.clear();
          (root.querySelector('#mmp') as HTMLElement).style.width = '0%';
          (root.querySelector('#mmr') as HTMLElement).textContent = String(round);
          (root.querySelector('#mmb') as HTMLElement).textContent = String(best('memory'));
          setTimeout(() => (lock = false), 1100);
        }, 550);
      }, 700);
    }

    const timer = setInterval(() => {
      if (over || endless) return;
      left--; (root.querySelector('#mmt') as HTMLElement).textContent = String(left);
      if (left <= 0) finish(false);
    }, 1000);
    function finish(win: boolean) { if (over) return; over = true; clearInterval(timer); setTimeout(() => done(win), 500); }
    return () => { over = true; clearInterval(timer); };
  },
};
