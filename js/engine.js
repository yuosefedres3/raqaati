// غلاف حول محرك Stockfish (بشتغل داخل Web Worker). الطلبات بتتنفذ واحد ورا التاني.
(function (root) {
  'use strict';
  class Engine {
    constructor(url) {
      this.url = url;
      this.queue = Promise.resolve();
      this.listener = null;
      this.boot();
    }

    boot() {
      this.ready = new Promise((resolve, reject) => {
        try {
          this.worker = new Worker(this.url);
        } catch (e) { reject(e); return; }
        const timer = setTimeout(() => reject(new Error('engine timeout')), 15000);
        this.worker.onerror = () => { clearTimeout(timer); reject(new Error('engine failed')); };
        this.listener = (line) => {
          if (line === 'uciok') { clearTimeout(timer); resolve(); }
        };
        this.worker.onmessage = (e) => this.listener && this.listener(String(e.data));
        this.worker.postMessage('uci');
      });
      this.ready.catch(() => {});
    }

    search(fen, { skill = 20, depth, movetime, multipv = 1 } = {}) {
      const job = () => this.ready.then(() => new Promise((resolve) => {
        const found = [];
        this.listener = (line) => {
          const m = /score (cp|mate) (-?\d+)/.exec(line);
          if (m && line.startsWith('info') && !/bound/.test(line)) {
            const k = Number((/ multipv (\d+)/.exec(line) || [0, 1])[1]) - 1;
            const pv = (/ pv (.+)$/.exec(line) || [0, ''])[1].split(' ');
            found[k] = m[1] === 'cp' ? { cp: +m[2], mate: null, pv } : { cp: null, mate: +m[2], pv };
          }
          if (line.startsWith('bestmove')) {
            const best = line.split(' ')[1];
            this.listener = null;
            const first = found[0] || { cp: 0, mate: null, pv: [] };
            resolve({ best: best === '(none)' ? null : best, cp: first.cp, mate: first.mate, pv: first.pv, second: found[1] || null });
          }
        };
        this.worker.postMessage(`setoption name MultiPV value ${multipv}`);
        this.worker.postMessage(`setoption name Skill Level value ${skill}`);
        this.worker.postMessage(`position fen ${fen}`);
        this.worker.postMessage(depth ? `go depth ${depth}` : `go movetime ${movetime || 800}`);
      }));
      const result = this.queue.then(job);
      this.queue = result.catch(() => {});
      return result;
    }
  }
  root.Engine = Engine;
})(this);
