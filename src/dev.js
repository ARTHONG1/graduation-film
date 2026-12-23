import { paint } from './demo.js';
import { Film } from './film.js'; import { SCENES } from './util.js';
window.SCENES = SCENES;
window.boot = async (only) => { const f = new Film(document.querySelector('canvas')), ph = []; for (const i of only ?? [1,2,3,4,5,6,7,8,9,10,11,12]) { const c = paint(String(i).padStart(2, '0')); ph.push({ canvas: c, aspect: c.width / c.height, fx: .5, fy: .42 }); }
  let k = 0; const lists = {}; for (const s of SCENES) lists[s.id] = s.id === 'title' ? [ph[0]] : s.id === 'finale' ? [ph.at(-1)] : Array.from({ length: s.slots }, () => ph[k++ % ph.length]);
  await f.load({ list: id => lists[id], data: { name: '김하늘', school: '한빛고등학교', year: '2027', date: "'27 02 12", from: '너의 친구들', message: '함께 웃던 교실도\n늘 걷던 복도도\n이제는 추억이 되겠지.\n어디에 있든 너답게 빛나길.\n졸업 진심으로 축하해!', big: '졸업', end: '졸업을 축하해', caps: ['우리의 봄', '평생 친구', '고마워', '김하늘'], lineCaps: ['안녕, 우리의 교실', '수고했어', '또 만나자', '사랑해'] } }); window.film = f; return ph.map(p => p.aspect.toFixed(2)); };
window.shot = (T, o) => { film.render(T, o); return film.canvas.toDataURL('image/jpeg', .9); };
