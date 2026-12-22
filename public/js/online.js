// اللعب أونلاين بين شخصين: رسائل MQTT صغيرة فوق WebSocket عن طريق وسيط عام
(function (root) {
  'use strict';
  const BROKER = 'wss://broker.emqx.io:8084/mqtt';
  const ROOT = 'raqaati/v1/';

  const text = (s) => { const b = new TextEncoder().encode(s); return [b.length >> 8, b.length & 255, ...b]; };
  function packet(header, body) {
    const length = [];
    let n = body.length;
    do { length.push((n % 128) | (n > 127 ? 128 : 0)); n = Math.floor(n / 128); } while (n);
    return new Uint8Array([header, ...length, ...body]);
  }

  // بيفصل الحزم من تيار البايتات: [النوع، المحتوى]
  function reader(handle) {
    let buffer = new Uint8Array(0);
    return (chunk) => {
      const next = new Uint8Array(buffer.length + chunk.length);
      next.set(buffer); next.set(chunk, buffer.length);
      buffer = next;
      for (;;) {
        let length = 0, scale = 1, i = 1;
        for (; i < buffer.length; i++, scale *= 128) {
          length += (buffer[i] & 127) * scale;
          if (!(buffer[i] & 128)) break;
        }
        const start = i + 1;
        if (i >= buffer.length || buffer.length < start + length) return;
        handle(buffer[0], buffer.subarray(start, start + length));
        buffer = buffer.slice(start + length);
      }
    };
  }

  /* غرفة فيها جهتين w و b. كل جهة بتنشر حالتها (retained)، فاللي بيدخل متأخر أو بيحدّث الصفحة بيلاقيها.
     connect(code, { message(side, state, live), status(connected) }) → { send(side, state), close() } */
  function connect(code, handlers) {
    const decoder = new TextDecoder();
    let socket, ping, retry, closed = false, ready = false;
    const last = new Map();
    const publish = (side, state) => socket.send(packet(0x31, [...text(ROOT + code + '/' + side), ...new TextEncoder().encode(JSON.stringify(state))]));

    function open() {
      socket = new WebSocket(BROKER, 'mqtt');
      socket.binaryType = 'arraybuffer';
      const read = reader((header, body) => {
        const type = header >> 4;
        if (type === 2) socket.send(packet(0x82, [0, 1, ...text(ROOT + code + '/+'), 0]));
        if (type === 9) {
          ready = true;
          handlers.status(true);
          for (const [side, state] of last) publish(side, state);
        }
        if (type === 3) {
          const n = (body[0] << 8) | body[1];
          const side = decoder.decode(body.subarray(2, 2 + n)).split('/').pop();
          try { handlers.message(side, JSON.parse(decoder.decode(body.subarray(2 + n))), !(header & 1)); } catch { /* رسالة غريبة */ }
        }
      });
      socket.onopen = () => {
        const id = 'rq' + Math.random().toString(36).slice(2, 12);
        socket.send(packet(0x10, [...text('MQTT'), 4, 2, 0, 60, ...text(id)]));
        ping = setInterval(() => socket.send(new Uint8Array([0xc0, 0])), 30000);
      };
      socket.onmessage = (e) => read(new Uint8Array(e.data));
      socket.onclose = () => {
        clearInterval(ping);
        ready = false;
        if (closed) return;
        handlers.status(false);
        retry = setTimeout(open, 3000);
      };
    }
    open();

    return {
      send(side, state) { last.set(side, state); if (ready) publish(side, state); },
      close() { closed = true; clearTimeout(retry); clearInterval(ping); socket.close(); },
    };
  }

  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  // الطرفين بيحسبوا نفس رمز المباراة التانية
  const nextCode = (code) => [...code].map((c, i) => alphabet[(alphabet.indexOf(c) + i + 1) % alphabet.length]).join('');
  function newCode() {
    return Array.from(root.crypto.getRandomValues(new Uint8Array(8)), (n) => alphabet[n % alphabet.length]).join('');
  }

  const api = { connect, newCode, nextCode, reader, packet };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Online = api;
})(this);
