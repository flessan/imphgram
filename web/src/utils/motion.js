// Central anime.js motion layer. Every effect respects the Playground motion
// setting and the OS reduced-motion preference before touching the DOM.
import { animate, createTimeline, stagger, utils, spring, remove, random } from 'animejs';
import { loadPlayground } from './playground.js';

export function motionProfile() {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return { level: 'off', enabled: false, reduced: false, scale: 0 };
  }
  const settings = loadPlayground();
  const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const level = settings.motion === 'off' ? 'off' : (prefersReduced || settings.motion === 'reduced') ? 'reduced' : 'full';
  return { level, enabled: level !== 'off', reduced: level === 'reduced', scale: level === 'full' ? 1 : 0 };
}
export const motionAllowed = () => motionProfile().enabled;

const softSpring = () => spring({ stiffness: 190, damping: 17, mass: 0.9 });
const outEase = 'out(3)';

export function pageEnter(node) {
  const profile = motionProfile();
  if (!node || !profile.enabled) return null;
  const children = Array.from(node.children || []).slice(0, 8);
  const distance = profile.reduced ? 0 : 14;
  utils.set(node, { opacity: 0, translateY: distance });
  const timeline = createTimeline({ defaults: { ease: outEase } });
  timeline.add(node, { opacity: 1, translateY: 0, duration: profile.reduced ? 160 : 340 }, 0);
  if (children.length) {
    utils.set(children, { opacity: 0, translateY: profile.reduced ? 0 : 10 });
    timeline.add(children, { opacity: 1, translateY: 0, duration: profile.reduced ? 140 : 300, delay: stagger(45) }, 90);
  }
  return timeline;
}

export function modalEnter(backdrop, surface) {
  const profile = motionProfile();
  if (!backdrop || !surface || !profile.enabled) return null;
  utils.set(backdrop, { opacity: 0 });
  utils.set(surface, { opacity: 0, translateY: profile.reduced ? 0 : 18, scale: profile.reduced ? 1 : 0.965 });
  const timeline = createTimeline();
  timeline.add(backdrop, { opacity: 1, duration: 180, ease: outEase }, 0);
  timeline.add(surface, {
    opacity: 1, translateY: 0, scale: 1,
    duration: profile.reduced ? 160 : 420,
    ease: profile.reduced ? outEase : softSpring(),
  }, 40);
  return timeline;
}

export function pickerEnter(container) {
  const profile = motionProfile();
  if (!container || !profile.enabled) return null;
  const items = container.querySelectorAll('.reaction-picker-item, .reaction-picker-more');
  if (!items.length) return null;
  utils.set(items, { opacity: 0, scale: profile.reduced ? 1 : 0.72, translateY: profile.reduced ? 0 : 8 });
  return animate(items, {
    opacity: 1, scale: 1, translateY: 0,
    duration: profile.reduced ? 140 : 380,
    delay: stagger(profile.reduced ? 12 : 26),
    ease: profile.reduced ? outEase : softSpring(),
  });
}

export function listEnter(container, selector = '.post-card', limit = 10) {
  const profile = motionProfile();
  if (!container || !profile.enabled) return null;
  const items = Array.from(container.querySelectorAll(selector)).slice(0, limit);
  if (!items.length) return null;
  utils.set(items, { opacity: 0, translateY: profile.reduced ? 0 : 16 });
  return animate(items, {
    opacity: 1, translateY: 0,
    duration: profile.reduced ? 150 : 360,
    delay: stagger(profile.reduced ? 18 : 55),
    ease: outEase,
  });
}

export function pop(element) {
  const profile = motionProfile();
  if (!element || !profile.enabled || profile.reduced) return null;
  return animate(element, {
    scale: [1, 0.94, 1.045, 1],
    duration: 320,
    ease: softSpring(),
  });
}

export function ripple(target, clientX, clientY) {
  const profile = motionProfile();
  if (!target || !profile.enabled || profile.reduced) return null;
  const rect = target.getBoundingClientRect();
  const node = document.createElement('span');
  node.className = 'play-ripple';
  const size = Math.max(rect.width, rect.height) * 1.65;
  node.style.width = node.style.height = `${size}px`;
  node.style.left = `${clientX - rect.left - size / 2}px`;
  node.style.top = `${clientY - rect.top - size / 2}px`;
  if (getComputedStyle(target).position === 'static') target.style.position = 'relative';
  target.style.overflow = 'hidden';
  target.appendChild(node);
  const animation = animate(node, {
    scale: [0, 1], opacity: [0.16, 0],
    duration: 620, ease: outEase,
    onComplete: () => node.remove(),
  });
  setTimeout(() => node.remove(), 750);
  return animation;
}

/** Small celebratory particle burst when a reaction is applied. */
export function reactionBurst(anchor, color = 'var(--md-primary)') {
  const profile = motionProfile();
  if (!anchor || !profile.enabled || profile.reduced) return null;
  const rect = anchor.getBoundingClientRect();
  const host = document.createElement('span');
  host.className = 'reaction-burst';
  host.style.left = `${rect.left + rect.width / 2}px`;
  host.style.top = `${rect.top + rect.height / 2}px`;
  const particles = Array.from({ length: 8 }, () => {
    const particle = document.createElement('i');
    particle.style.background = color;
    host.appendChild(particle);
    return particle;
  });
  document.body.appendChild(host);
  const timeline = createTimeline({ onComplete: () => host.remove() });
  particles.forEach((particle, index) => {
    const angle = (Math.PI * 2 * index) / particles.length;
    const distance = random(26, 46);
    timeline.add(particle, {
      translateX: Math.cos(angle) * distance,
      translateY: Math.sin(angle) * distance,
      scale: [1, 0], opacity: [1, 0],
      duration: random(420, 620), ease: outEase,
    }, 0);
  });
  pop(anchor);
  return timeline;
}

export function cleanupMotion(targets) {
  if (targets) remove(targets);
}
