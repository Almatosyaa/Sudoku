import { sfx } from '../audio';
// Мини-игра «Найди пару»: 8 пар карточек с украшениями, всё найти за TIME секунд.
import type { MiniGame } from './types';
import { best } from './best';

const TIME = 60;
// Рисунки на карточках: жемчуг, кольцо, бант, веер, сердце, луна, цветок, звезда
const ICONS = [
  '<circle cx="20" cy="20" r="11" fill="#f3ead8" stroke="#15110e" stroke-width="1.6"/><ellipse cx="16" cy="15" rx="3.5" ry="2.2" fill="#fff"/>',
  '<circle cx="20" cy="23" r="9" fill="none" stroke="#b8862b" stroke-width="3.5"/><path d="M16 12l4-5 4 5-4 3z" fill="#dfe7ff" stroke="#15110e" stroke-width="1.2"/>',
  '<path d="M20 19c-6-9-13-8-13-2s8 6 13 2zM20 19c6-9 13-8 13-2s-8 6-13 2zM18 21l-4 11 4-1 2 3 1-13M22 21l4 11-4-1-2 3" fill="#c4161c" stroke="#15110e" stroke-width="1.3"/><circle cx="20" cy="19" r="2.6" fill="#15110e"/>',
  '<path d="M20 31L6 16a20 20 0 0 1 28 0z" fill="#123a91" stroke="#15110e" stroke-width="1.4"/><path d="M20 31L13 11M20 31v-21M20 31l7-20" stroke="#f4ecd2" stroke-width="1.2"/>',
  '<path d="M20 31C9 23 6 18 6 13c0-4 3-7 7-7 3 0 5.5 2 7 4.5C21.5 8 24 6 27 6c4 0 7 3 7 7 0 5-3 10-14 18z" fill="#c4161c" stroke="#15110e" stroke-width="1.5"/>',
  '<path d="M26 7a13 13 0 1 0 6 20A11 11 0 0 1 26 7z" fill="#d99a00" stroke="#15110e" stroke-width="1.5"/>',
  '<g fill="#e45a8c" stroke="#15110e" stroke-width="1.2"><circle cx="20" cy="11" r="5.5"/><circle cx="28.5" cy="17" r="5.5"/><circle cx="25.5" cy="27" r="5.5"/><circle cx="14.5" cy="27" r="5.5"/><circle cx="11.5" cy="17" r="5.5"/></g><circle cx="20" cy="20" r="4" fill="#d99a00" stroke="#15110e" stroke-width="1.2"/>',
  '<path d="M20 5l4.3 9.5 10.2 1-7.7 6.9 2.3 10.1L20 27.3l-9.1 5.2 2.3-10.1-7.7-6.9 10.2-1z" fill="#3e5d0c" stroke="#15110e" stroke-width="1.4"/>',
];

export const memory: MiniGame = {
  id: 'memory',
  name: 'Найди пару',
  rules: `Переворачивай карточки и находи одинаковые. Найди все 8 пар за ${TIME} секунд.`,
  endlessRules: 'Без таймера: нашёл все пары, карточки перемешиваются, и начинается новый раунд.',
  start(root, done, endless = false) {
    const deck = [...ICONS.keys(), ...ICONS.keys()];
    const shuffle = () => { for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; } };
    shuffle();
    let open: number[] = [], found = 0, left = TIME, over = false, lock = false, round = 1;

    root.innerHTML = `<div class="mg-bar"><span>Пары <b id="mms">0</b> / 8</span>${endless ? `<span>Раунд <b id="mmr">1</b> · рекорд <b id="mmb">${best('memory')}</b></span>` : `<span id="mmt">${TIME}</span>`}</div>
      <div class="mg-prog"><i id="mmp"></i></div>
      <div class="mem">${deck.map((k, i) => `<button class="mc" data-i="${i}" aria-label="Карточка"><span class="back"></span><span class="face"><svg viewBox="0 0 40 40">${ICONS[k]}</svg></span></button>`).join('')}</div>`;
    const cards = [...root.querySelectorAll<HTMLElement>('.mc')];

    root.querySelector('.mem')!.addEventListener('click', e => {
      const c = (e.target as HTMLElement).closest('.mc') as HTMLElement | null;
      if (!c || over || lock) return;
      const i = +c.dataset.i!;
      if (c.classList.contains('up') || c.classList.contains('ok')) return;
      c.classList.add('up'); open.push(i); sfx('flip');
      if (open.length < 2) return;
      const [a, b] = open; open = [];
      if (deck[a] === deck[b]) {
        cards[a].classList.add('ok'); cards[b].classList.add('ok'); found++; setTimeout(() => sfx('pair'), 150);
        for (const k of [a, b]) cards[k].animate([{ transform: 'scale(1)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }], { duration: 420, delay: 300, easing: 'ease-out' });
        (root.querySelector('#mms') as HTMLElement).textContent = String(found);
        (root.querySelector('#mmp') as HTMLElement).style.width = found / 8 * 100 + '%';
        if (found === 8) { if (endless) nextRound(); else finish(true); }
      } else {
        lock = true;
        setTimeout(() => sfx('nope'), 380);
        setTimeout(() => { for (const k of [a, b]) cards[k].animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(0)' }], { duration: 260 }); }, 380);
        setTimeout(() => { cards[a].classList.remove('up'); cards[b].classList.remove('up'); lock = false; }, 950);
      }
    });

    // Новый раунд: карточки закрываются, тасуются и раздаются заново
    function nextRound() {
      lock = true; setTimeout(() => sfx('round'), 300);
      best('memory', round);
      setTimeout(() => {
        cards.forEach(c => c.classList.remove('up', 'ok'));
        setTimeout(() => {
          shuffle();
          cards.forEach((c, i) => {
            c.querySelector('.face')!.innerHTML = `<svg viewBox="0 0 40 40">${ICONS[deck[i]]}</svg>`;
            c.animate([{ transform: 'scale(1)' }, { transform: `translate(${(Math.random() - .5) * 60}px,${(Math.random() - .5) * 60}px) scale(.6) rotate(${(Math.random() - .5) * 40}deg)` }, { transform: 'scale(1)' }], { duration: 700, delay: i * 25, easing: 'ease-in-out' });
          });
          found = 0; round++;
          (root.querySelector('#mms') as HTMLElement).textContent = '0';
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
