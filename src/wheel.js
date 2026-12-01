// S003 뽑기판 · 원형 돌림판 (Canvas 2D). 외부 라이브러리 없음.
import { randomInt } from './core.js';

const TAU = Math.PI * 2;
const PALETTE = ['#1d1d19', '#e2542c', '#2f6b4f', '#3b4b8f', '#7a4b2a', '#8c2f57', '#23696f', '#5b5730'];
const FONT = "'Helvetica Neue', Helvetica, 'Apple SD Gothic Neo', 'Noto Sans KR', Arial, sans-serif";

export class Wheel {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.items = [];
    this.rotation = -Math.PI / 2;
    this.spinning = false;
    this.size = 320;
  }

  setItems(items) {
    this.items = items.slice();
    this.draw();
  }

  resize() {
    const host = this.canvas.parentElement;
    const available = host ? host.clientWidth : 320;
    const size = Math.max(220, Math.min(available, 460));
    const dpr = Math.min(globalThis.devicePixelRatio || 1, 3);
    this.size = size;
    this.canvas.style.width = `${size}px`;
    this.canvas.style.height = `${size}px`;
    this.canvas.width = Math.round(size * dpr);
    this.canvas.height = Math.round(size * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.draw();
  }

  draw() {
    const ctx = this.ctx;
    const size = this.size;
    const center = size / 2;
    const radius = center - 6;
    ctx.clearRect(0, 0, size, size);

    const n = this.items.length;
    if (n === 0) {
      ctx.beginPath();
      ctx.arc(center, center, radius, 0, TAU);
      ctx.fillStyle = '#efe9dc';
      ctx.fill();
      ctx.fillStyle = '#6f6a60';
      ctx.font = `600 ${Math.round(size * 0.05)}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('—', center, center);
      return;
    }

    const seg = TAU / n;
    for (let i = 0; i < n; i += 1) {
      const start = -Math.PI / 2 + i * seg + this.rotation;
      ctx.beginPath();
      ctx.moveTo(center, center);
      ctx.arc(center, center, radius, start, start + seg);
      ctx.closePath();
      ctx.fillStyle = PALETTE[i % PALETTE.length];
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.35)';
      ctx.lineWidth = 1;
      ctx.stroke();

      if (seg > 0.055) {
        const label = this.items[i];
        const maxChars = Math.max(3, Math.floor((radius * seg) / (size * 0.028)));
        const shown = label.length > maxChars ? `${label.slice(0, maxChars)}…` : label;
        ctx.save();
        ctx.translate(center, center);
        ctx.rotate(start + seg / 2);
        ctx.fillStyle = '#fffdf8';
        ctx.font = `600 ${Math.round(Math.min(size * 0.042, Math.max(9, radius * seg * 0.42)))}px ${FONT}`;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(shown, radius - size * 0.045, 0);
        ctx.restore();
      }
    }

    ctx.beginPath();
    ctx.arc(center, center, size * 0.11, 0, TAU);
    ctx.fillStyle = '#f4f1ea';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#dcd5c8';
    ctx.stroke();
    ctx.fillStyle = '#151512';
    ctx.font = `800 ${Math.round(size * 0.045)}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('DRAW', center, center);
  }

  /**
   * index 조각으로 멈추게 회전한다. 끝나면 true.
   * @param {number} index items 안의 당첨 인덱스
   * @param {{duration?: number, turns?: number}} options
   */
  spin(index, { duration = 3400, turns = 5 } = {}) {
    if (this.spinning || this.items.length === 0) return Promise.resolve(false);
    const n = this.items.length;
    const seg = TAU / n;
    const jitter = ((randomInt(1000) / 1000) - 0.5) * 0.62;
    const base = -((index + 0.5 + jitter) * seg);
    const delta = (((base - this.rotation) % TAU) + TAU) % TAU;
    const total = delta + TAU * turns;
    const from = this.rotation;
    const reduce = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    const time = reduce ? Math.min(500, duration) : duration;
    const startAt = performance.now();
    this.spinning = true;

    return new Promise((resolve) => {
      const step = (now) => {
        const t = Math.min(1, (now - startAt) / time);
        const eased = 1 - Math.pow(1 - t, 3);
        this.rotation = from + total * eased;
        this.draw();
        if (t < 1) {
          requestAnimationFrame(step);
        } else {
          this.rotation = (from + total) % TAU;
          this.draw();
          this.spinning = false;
          resolve(true);
        }
      };
      requestAnimationFrame(step);
    });
  }
}
