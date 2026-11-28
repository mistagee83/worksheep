// The Worksheep mascot inline, so the skin's --sheep-* colours reach it (SPEC 7.1, 11.3). An <img> would
// keep the default colours. The SVG files are our own (public/img/brand/), fetched once per pose.
import { h } from './dom.js';

const cache = new Map();
const load = (pose) => {
  if (!cache.has(pose)) {
    cache.set(pose, fetch(`/img/brand/mascot-${pose}.svg`).then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status))))));
  }
  return cache.get(pose);
};

/** A decorative mascot (aria-hidden) in pose "happy" or "default". */
export function mascot(pose = 'happy', cls = '') {
  const el = h(`span.mascot${cls ? `.${cls}` : ''}`, { 'aria-hidden': 'true' });
  load(pose).then((svg) => {
    el.innerHTML = svg.replace(/<title>[^<]*<\/title>/, '').replace(/ role="img"| aria-label="[^"]*"/g, '');
  }).catch(() => {
    cache.delete(pose);
    el.replaceChildren(h('img', { src: `/img/brand/mascot-${pose}.svg`, alt: '' }));
  });
  return el;
}
