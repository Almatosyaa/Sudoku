// Выбор мини-игры за подсказку
import type { MiniGame } from './types';
import { match3 } from './match3';
import { memory } from './memory';
import { koi } from './koi';
import { gameMusic, sfx } from '../audio';

const SOON = [{ name: 'Вторая игра', rules: 'Скоро' }, { name: 'Третья игра', rules: 'Скоро' }];
export const GAMES: MiniGame[] = [match3, koi, memory];

const $ = (s: string) => document.querySelector(s) as HTMLElement;
let stop: (() => void) | null = null;
let closing: Animation | null = null;

export function openGames(games: MiniGame[], onResult: (win: boolean) => void, sandbox = false) {
  const box = $('#mg'), body = $('#mgbody');
  const close = () => {
    stop?.(); stop = null; gameMusic(null);
    closing = box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: 'ease-in' });
    closing.onfinish = () => { box.hidden = true; closing = null; };
  };
  $('#mgclose').onclick = () => { close(); onResult(false); };

  const list = () => {
    gameMusic(null);
    $('#mgtitle').textContent = sandbox ? 'Мини-игры' : 'Подсказка за игру';
    body.innerHTML = `<p class="mgtext">${sandbox ? 'Играй просто так, без судоку.' : 'Выиграй в мини-игру, и подсказка твоя.'}</p><div class="mglist">${
      games.map((g, k) => `<button data-k="${k}"><b>${g.name}</b><small>${sandbox && g.endlessRules ? g.endlessRules : g.rules}</small></button>`).join('')}${
      SOON.slice(0, 3 - games.length).map(g => `<button disabled><b>${g.name}</b><small>${g.rules}</small></button>`).join('')}</div>`;
    body.querySelectorAll<HTMLElement>('[data-k]').forEach(b => (b.onclick = () => play(games[+b.dataset.k!])));
  };

  const play = (g: MiniGame) => {
    $('#mgtitle').textContent = g.name;
    body.innerHTML = '<div id="mgplay"></div>';
    gameMusic(g.id as any);
    stop = g.start($('#mgplay'), (win, summary) => {
      stop = null;
      const again = '<button class="big" id="mgagain">Ещё раз</button><button class="ghost" id="mgback">Другая игра</button>';
      body.innerHTML = `<div class="mgres"><h4>${summary ? (win ? 'Рекорд!' : 'Игра окончена') : win ? 'Победа!' : 'Не вышло'}</h4><p>${
        summary ? summary : sandbox ? (win ? 'Отлично сыграно.' : 'Попробуй ещё раз.') : win ? 'Подсказка уже на поле.' : 'Попробуй ещё раз или выбери другую игру.'}</p>
        <div class="row">${win && !sandbox ? '<button class="big" id="mgok">К судоку</button>' : again}</div></div>`;
      sfx(win ? 'gwin' : 'glose', 1, g.id === 'koi' ? 'koto' : 'bell');
      if (win) confetti(body);
      if (win && !sandbox) { onResult(true); $('#mgok').onclick = close; }
      else { $('#mgagain').onclick = () => play(g); $('#mgback').onclick = list; }
    }, sandbox);
  };

  if (closing) { closing.onfinish = null; closing.cancel(); closing = null; }
  box.hidden = false;
  box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });
  box.firstElementChild!.animate([{ transform: 'translateY(30px) scale(.96)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 320, easing: 'cubic-bezier(.2,.9,.3,1.2)' });
  list();
}

// Дождь из жемчужин за победу
function confetti(root: HTMLElement) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const layer = document.createElement('div'); layer.className = 'pearls';
  root.appendChild(layer);
  for (let i = 0; i < 26; i++) {
    const p = document.createElement('i');
    const size = 8 + Math.random() * 12;
    p.style.cssText = `left:${Math.random() * 100}%;width:${size}px;height:${size}px`;
    layer.appendChild(p);
    p.animate([{ transform: `translateY(-30px) scale(.4)`, opacity: 0 }, { opacity: 1, offset: .15 },
      { transform: `translate(${(Math.random() - .5) * 80}px, ${260 + Math.random() * 120}px) scale(1)`, opacity: 0 }],
      { duration: 1400 + Math.random() * 900, delay: Math.random() * 400, easing: 'cubic-bezier(.2,.6,.4,1)', fill: 'forwards' });
  }
  setTimeout(() => layer.remove(), 2800);
}
