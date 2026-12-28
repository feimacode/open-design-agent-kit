// The gallery's Share dialog and the pictures it makes (openspec add-share-dialog-and-slide-view).
// A plain script: the site serves it as share.js, and the build runs `draw` in its own browser
// for the link previews. A page says what it shares in <script type="application/json" data-share>
// (ShareData in scripts/galleryShare.ts); everything else is made here, when someone asks for it,
// in their own browser, so the pictures take no room on the site and nothing is sent anywhere.
(() => {
  // ── What each app takes ──────────────────────────────────────────────────
  // `max` is the app's own limit of pictures in one post. An app with `open(data, text)` starts a post
  // from a link; the others have no such address, so their pictures are handed over and `home` opens.

  const POST = { id: 'post', label: 'Post', w: 1080, h: 1350 };
  const APPS = [
    { id: 'email', name: 'Email', color: '#475569', max: 0, open: (d, text) => `mailto:?subject=${encodeURIComponent(subject(d))}&body=${encodeURIComponent(text)}`, action: 'Write the email', hint: 'Opens your email app with the message ready to send.' },
    { id: 'x', name: 'X', color: '#000000', max: 4, sizes: [{ id: 'post', label: 'Post', w: 1600, h: 900 }], open: (d, text) => `https://x.com/intent/tweet?${query({ text, url: d.url })}`, action: 'Open X', hint: 'The link shows a large preview by itself. Add the pictures if you want more than one.' },
    { id: 'instagram', name: 'Instagram', color: 'linear-gradient(45deg,#f58529,#dd2a7b 50%,#8134af)', max: 20, sizes: [POST, { id: 'story', label: 'Story', w: 1080, h: 1920 }], home: 'https://www.instagram.com/', hint: 'Links in a caption can’t be tapped on Instagram. In a story, add one with the link sticker.' },
    { id: 'xiaohongshu', name: 'Xiaohongshu', color: '#ff2442', max: 18, sizes: [{ id: 'note', label: 'Note', w: 1080, h: 1440 }], home: 'https://creator.xiaohongshu.com/', plain: true, hint: 'The pictures and the text carry no web address or QR code, which notes there are better without.' },
    { id: 'wechat', name: 'WeChat', color: '#07a83a', max: 9, sizes: [{ id: 'moments', label: 'Moments', w: 1080, h: 1440 }], qr: true, scan: true, hint: 'The first picture has a QR code: people press and hold it to open the page.' },
    { id: 'reddit', name: 'Reddit', color: '#ff4500', max: 20, sizes: [POST], open: (d) => `https://www.reddit.com/submit?${query({ url: d.url, title: subject(d) })}`, action: 'Open Reddit', hint: 'Opens a link post with its title filled in. Many communities prefer pictures and say how they want your own work shared, so read their rules first.' },
    { id: 'linkedin', name: 'LinkedIn', color: '#0a66c2', max: 20, sizes: [POST], pdf: true, open: (d) => `https://www.linkedin.com/sharing/share-offsite/?${query({ url: d.url })}`, action: 'Open LinkedIn', hint: 'LinkedIn takes only the link, so paste the text yourself.' },
    { id: 'youtube', name: 'YouTube', color: '#e60023', max: 10, sizes: [{ id: 'post', label: 'Post', w: 1080, h: 1080 }], home: 'https://www.youtube.com/', hint: 'On YouTube, choose Create, then Create post, and add the pictures.' },
  ];
  const ICONS = /*ICONS*/ {};

  const query = (values) => Object.entries(values).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
  const subject = (d) => (d.by ? `${d.title}, by ${d.by}` : d.title);

  /** The words for a post. Chinese for the two apps people read in Chinese; everyone can change them before posting. */
  function words(d, app) {
    if (app.id === 'x') return `${d.about}.`;
    if (app.id === 'email') return `${d.about}.\n\n${d.url}`;
    if (app.id === 'linkedin') return `${d.about}. ${d.credit}`;
    if (app.id === 'xiaohongshu') return `${d.zh.about}\n${d.zh.credit}\n\n${d.zh.tags.map((t) => `#${t}`).join(' ')}`;
    if (app.id === 'wechat') return `${d.zh.about}\n${d.zh.credit}\n${d.url}`;
    const text = `${d.about}.\n\n${d.credit}\n${d.url}`;
    return app.id === 'instagram' ? `${text}\n\n${d.tags.map((t) => `#${t}`).join(' ')}` : text;
  }

  // ── The pictures ─────────────────────────────────────────────────────────

  /**
   * Which designs go on each picture of a set. A wide page on an upright picture shares it with the
   * next one, and upright pages on a wide picture stand side by side, or each would be small. A creator's or a collection's set opens with several designs together.
   */
  function plan(d, size, max) {
    const pages = d.pages.map((_, i) => i);
    if (!pages.length || !max) return [];
    const wide = d.pages.filter((p) => p.a > 1.45).length > d.pages.length / 2;
    const tall = size.h / size.w;
    const each = d.many ? 1 : wide && tall > 1.2 ? (tall > 1.6 ? 3 : 2) : !wide && tall < 0.7 && d.pages[0].a < 1 ? 3 : 1;
    const sets = [];
    for (let i = 0; i < pages.length; i += each) sets.push(pages.slice(i, i + each));
    return (d.many && pages.length > 1 ? [pages.slice(0, 4), ...sets] : sets).slice(0, max);
  }

  const FONT = '"Albert Sans",-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif';

  const loaded = new Map();
  /** The picture at an address, or null; each is fetched once. */
  function image(src) {
    if (!loaded.has(src)) {
      loaded.set(
        src,
        new Promise((done) => {
          const i = new Image();
          i.onload = () => done(i);
          i.onerror = () => done(null);
          i.src = src;
        }),
      );
    }
    return loaded.get(src);
  }

  /** The designs in one to four rows, whichever fills the space best; nothing is cropped. */
  function rows(shapes, W, H, gap) {
    let best;
    for (let mask = 0; mask < 1 << (shapes.length - 1); mask++) {
      const lines = [[]];
      shapes.forEach((_, i) => {
        if (i && (mask >> (i - 1)) & 1) lines.push([]);
        lines[lines.length - 1].push(i);
      });
      const full = lines.map((l) => (W - gap * (l.length - 1)) / l.reduce((s, i) => s + shapes[i], 0));
      const k = Math.min(1, (H - gap * (lines.length - 1)) / full.reduce((s, h) => s + h, 0));
      const heights = full.map((h) => h * k);
      const areas = lines.flatMap((l, j) => l.map((i) => heights[j] ** 2 * shapes[i]));
      const score = areas.reduce((s, a) => s + a, 0) + Math.min(...areas) * shapes.length;
      if (!best || score > best.score) best = { lines, heights, score };
    }
    let y = (H - best.heights.reduce((s, h) => s + h, 0) - gap * (best.lines.length - 1)) / 2;
    return best.lines.flatMap((l, j) => {
      const h = best.heights[j];
      let x = (W - l.reduce((s, i) => s + shapes[i] * h, 0) - gap * (l.length - 1)) / 2;
      const boxes = l.map((i) => {
        const box = { x, y, w: shapes[i] * h, h };
        x += box.w + gap;
        return box;
      });
      y += h + gap;
      return boxes;
    });
  }

  /** Text no wider than `room`: smaller down to `least`, then cut with an ellipsis. Sets the font. */
  function fit(c, text, weight, size, least, room) {
    let s = size;
    c.font = `${weight} ${s}px ${FONT}`;
    while (c.measureText(text).width > room && s > least) c.font = `${weight} ${(s -= 1)}px ${FONT}`;
    if (c.measureText(text).width <= room) return text;
    const t = Array.from(text);
    while (t.length > 1 && c.measureText(`${t.join('')}…`).width > room) t.pop();
    return `${t.join('').trimEnd()}…`;
  }

  /** The designs' own colours, out of focus. Scaling up from a few pixels blurs in every browser; canvas filters don't work in Safari. */
  function ambient(c, picture, W, H) {
    c.fillStyle = '#e9e7ef';
    c.fillRect(0, 0, W, H);
    if (!picture) return;
    // Down in steps, so that a few pixels stand for the whole picture and not for whatever they land on.
    let small = picture;
    for (const n of [384, 96, 24, 6]) {
      const step = document.createElement('canvas');
      step.width = step.height = n;
      const s = step.getContext('2d');
      s.fillStyle = '#ffffff';
      s.fillRect(0, 0, n, n);
      s.imageSmoothingQuality = 'high';
      s.drawImage(small, 0, 0, n, n);
      small = step;
    }
    const mid = document.createElement('canvas');
    mid.width = mid.height = 48;
    const m = mid.getContext('2d');
    m.imageSmoothingQuality = 'high';
    m.drawImage(small, 0.5, 0.5, 5, 5, 0, 0, 48, 48);
    c.imageSmoothingQuality = 'high';
    c.drawImage(mid, 1, 1, 46, 46, 0, 0, W, H);
    c.fillStyle = 'rgba(255,255,255,.18)';
    c.fillRect(0, 0, W, H);
  }

  function qrCode(c, qr, x, y, size) {
    c.fillStyle = '#ffffff';
    c.fillRect(x, y, size, size);
    c.save();
    c.translate(x, y);
    c.scale(size / qr.size, size / qr.size);
    c.fillStyle = '#000000';
    c.fill(new Path2D(qr.path));
    c.restore();
  }

  /**
   * One share picture. `show` says which designs are on it; `label` adds the card with the title, the
   * creator and the address; `qr` puts a QR code on that card in the address's place.
   */
  async function draw(canvas, d, { w: W, h: H, show, label, plain, qr }) {
    const c = canvas.getContext('2d');
    canvas.width = W;
    canvas.height = H;
    await Promise.all(['700 40px "Albert Sans"', '400 40px "Albert Sans"'].map((f) => document.fonts.load(f).catch(() => undefined)));
    const pictures = (await Promise.all(show.map((i) => image(d.pages[i].src)))).filter(Boolean);
    const photo = label && d.photo ? await image(d.photo) : null;
    const shapes = pictures.map((p) => p.naturalWidth / p.naturalHeight);
    // A page of the picture's own shape needs nothing around it.
    if (!label && pictures.length === 1 && Math.abs(shapes[0] / (W / H) - 1) < 0.02) {
      c.imageSmoothingQuality = 'high';
      c.drawImage(pictures[0], 0, 0, W, H);
      return;
    }
    ambient(c, pictures[0], W, H);
    const wide = W > H;
    // A story keeps clear of the app's own buttons at its top and bottom.
    const story = H / W > 1.6;
    const pad = Math.round(Math.min(W, H) * 0.05);
    const top = story ? 230 : pad;
    const bottom = H - (story ? 320 : pad);
    const foot = !label ? 0 : qr ? 236 : wide ? Math.round(H * 0.15) : 148;
    const room = bottom - top - (foot ? foot + pad * 0.75 : 0);
    if (pictures.length) {
      const bar = d.window ? Math.round(W * 0.028) : 0;
      rows(shapes, W - pad * 2, room - bar, Math.round(pad * 0.5)).forEach((b, i) => {
        const y = top + b.y + bar;
        const r = Math.round(Math.min(W, H) * 0.011);
        c.save();
        c.shadowColor = 'rgba(20,16,32,.34)';
        c.shadowBlur = pad * 0.8;
        c.shadowOffsetY = pad * 0.25;
        c.fillStyle = '#ffffff';
        c.beginPath();
        c.roundRect(pad + b.x, y - bar, b.w, b.h + bar, r);
        c.fill();
        c.restore();
        c.save();
        c.beginPath();
        c.roundRect(pad + b.x, y - bar, b.w, b.h + bar, r);
        c.clip();
        c.imageSmoothingQuality = 'high';
        c.drawImage(pictures[i], pad + b.x, y, b.w, b.h);
        if (bar) {
          c.fillStyle = '#eceaf0';
          c.fillRect(pad + b.x, y - bar, b.w, bar);
          c.fillStyle = '#b9b5c4';
          for (const n of [0, 1, 2]) {
            c.beginPath();
            c.arc(pad + b.x + bar * (0.7 + n * 0.62), y - bar / 2, bar * 0.17, 0, 7);
            c.fill();
          }
        }
        c.restore();
      });
    }
    if (!foot) return;

    const y = bottom - foot;
    c.save();
    c.shadowColor = 'rgba(20,16,32,.2)';
    c.shadowBlur = 30;
    c.shadowOffsetY = 8;
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.roundRect(pad, y, W - pad * 2, foot, 24);
    c.fill();
    c.restore();
    const inset = Math.round(foot * (qr ? 0.1 : 0.17));
    const dot = qr ? 96 : foot - inset * 2;
    const mid = y + foot / 2;
    const cx = pad + (qr ? 30 : inset) + dot / 2;
    c.save();
    c.beginPath();
    c.arc(cx, mid, dot / 2, 0, 7);
    c.fillStyle = '#6d3fe0';
    c.fill();
    c.clip();
    if (photo) c.drawImage(photo, cx - dot / 2, mid - dot / 2, dot, dot);
    else {
      c.fillStyle = '#ffffff';
      c.font = `700 ${Math.round(dot * 0.46)}px ${FONT}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(Array.from(d.name)[0].toUpperCase(), cx, mid + dot * 0.03);
    }
    c.restore();
    const left = cx + dot / 2 + 24;
    let right = W - pad - 34;
    c.textBaseline = 'alphabetic';
    const big = wide ? Math.round(foot * 0.36) : 42;
    const small = wide ? Math.round(foot * 0.22) : 27;
    if (qr) {
      const size = foot - inset * 2;
      right -= size - 8;
      qrCode(c, d.qr, right, y + inset, size);
      right -= 20;
    } else if (wide && !plain) {
      c.fillStyle = '#494949';
      c.textAlign = 'right';
      const text = fit(c, d.address, 400, small, small * 0.75, W * 0.42);
      c.fillText(text, right, mid + small * 0.35);
      right -= c.measureText(text).width + 28;
    }
    c.textAlign = 'left';
    const lines = [
      [d.title, 700, big, 0.62, '#202020'],
      [d.line, 400, small, 0.85, '#494949'],
      ...(qr ? [[d.zh.scan, 600, small, 0.8, '#5b2fc9']] : wide || plain ? [] : [[d.address, 600, 25, 0.72, '#5b2fc9']]),
    ];
    const height = lines.reduce((s, l) => s + l[2] * 1.22, 0);
    let base = mid - height / 2;
    for (const [text, weight, size, least, color] of lines) {
      c.fillStyle = color;
      const shown = fit(c, text, weight, size, Math.round(size * least), right - left);
      c.fillText(shown, left, base + size * 0.95);
      base += size * 1.22;
    }
  }

  const jpeg = (canvas) => new Promise((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error('no picture'))), 'image/jpeg', 0.92));

  /** A set of pictures for one app, as files. */
  async function pictures(d, app, size) {
    const sets = plan(d, size, app.max);
    const out = [];
    for (const [i, show] of sets.entries()) {
      const canvas = document.createElement('canvas');
      // Only the first picture carries the name, so the rest are all design.
      await draw(canvas, d, { w: size.w, h: size.h, show, label: i === 0, plain: app.plain, qr: app.qr && !!d.qr });
      out.push(new File([await jpeg(canvas)], `${d.file}-${app.id}${size.id === 'story' ? '-story' : ''}${sets.length > 1 ? `-${String(i + 1).padStart(2, '0')}` : ''}.jpg`, { type: 'image/jpeg' }));
    }
    return out;
  }

  // ── Files ────────────────────────────────────────────────────────────────

  const text = (s) => new TextEncoder().encode(s);

  function crc32(bytes) {
    let crc = -1;
    for (const b of bytes) {
      crc ^= b;
      for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
    return ~crc >>> 0;
  }

  /** A zip that stores its files as they are, since JPEGs don't get smaller. `files` are { name, bytes }. */
  function zip(files) {
    const parts = [];
    const index = [];
    let at = 0;
    for (const { name, bytes } of files) {
      const n = text(name);
      const crc = crc32(bytes);
      const head = (central) => {
        const v = new DataView(new ArrayBuffer(central ? 46 : 30));
        let p = 0;
        const u16 = (x) => (v.setUint16(p, x, true), (p += 2));
        const u32 = (x) => (v.setUint32(p, x, true), (p += 4));
        u32(central ? 0x02014b50 : 0x04034b50);
        if (central) u16(20);
        u16(20);
        u16(0x0800); // names are UTF-8
        u16(0);
        u16(0);
        u16(0x21); // 1 January 1980, the format's first day
        u32(crc);
        u32(bytes.length);
        u32(bytes.length);
        u16(n.length);
        u16(0);
        if (central) {
          u16(0);
          u16(0);
          u16(0);
          u32(0);
          u32(at);
        }
        return new Uint8Array(v.buffer);
      };
      index.push(head(true), n);
      const local = head(false);
      parts.push(local, n, bytes);
      at += local.length + n.length + bytes.length;
    }
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, files.length, true);
    end.setUint16(10, files.length, true);
    end.setUint32(12, index.reduce((s, b) => s + b.length, 0), true);
    end.setUint32(16, at, true);
    return new Blob([...parts, ...index, new Uint8Array(end.buffer)], { type: 'application/zip' });
  }

  /** A PDF with one JPEG on each page. `pages` are { bytes, w, h }. */
  function pdf(pages) {
    const parts = [];
    const offsets = [];
    let at = 0;
    const add = (part) => {
      const bytes = typeof part === 'string' ? text(part) : part;
      parts.push(bytes);
      at += bytes.length;
    };
    const object = (n, head, stream) => {
      offsets[n] = at;
      add(`${n} 0 obj\n${head}\n`);
      if (stream !== undefined) {
        add('stream\n');
        add(stream);
        add('\nendstream\n');
      }
      add('endobj\n');
    };
    add('%PDF-1.4\n');
    object(1, '<< /Type /Catalog /Pages 2 0 R >>');
    object(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] >>`);
    pages.forEach((p, i) => {
      const n = 3 + i * 3;
      const [w, h] = [p.w, p.h].map((v) => Math.round(v * 0.75 * 100) / 100);
      const content = `q ${w} 0 0 ${h} 0 0 cm /P Do Q`;
      object(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /P ${n + 2} 0 R >> >> /Contents ${n + 1} 0 R >>`);
      object(n + 1, `<< /Length ${content.length} >>`, content);
      object(n + 2, `<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.bytes.length} >>`, p.bytes);
    });
    const xref = at;
    const total = 3 + pages.length * 3;
    add(`xref\n0 ${total}\n0000000000 65535 f \n${offsets.slice(1).map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    return new Blob(parts, { type: 'application/pdf' });
  }

  async function pagesPdf(d) {
    const pages = [];
    for (const p of d.pages) {
      const i = await image(p.src);
      if (!i) continue;
      const canvas = document.createElement('canvas');
      canvas.width = i.naturalWidth;
      canvas.height = i.naturalHeight;
      const c = canvas.getContext('2d');
      c.fillStyle = '#ffffff';
      c.fillRect(0, 0, canvas.width, canvas.height);
      c.drawImage(i, 0, 0);
      pages.push({ bytes: new Uint8Array(await (await jpeg(canvas)).arrayBuffer()), w: canvas.width, h: canvas.height });
    }
    return pdf(pages);
  }

  function save(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 20000);
  }

  globalThis.feimaShare = { APPS, words, plan, draw, zip, pdf };
  if (typeof document === 'undefined') return;

  // ── The dialog ───────────────────────────────────────────────────────────

  /** An element with its attributes and children; text is always text. */
  function el(tag, attrs = {}, ...children) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else if (v === true) n.setAttribute(k, '');
      else if (v !== false && v !== undefined) n.setAttribute(k, v);
    }
    n.append(...children.filter((c) => c !== undefined && c !== false && c !== ''));
    return n;
  }
  function svg(d, attrs = {}, box = '0 0 24 24') {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    for (const [k, v] of Object.entries({ viewBox: box, 'aria-hidden': 'true', ...attrs })) s.setAttribute(k, v);
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', d);
    s.append(p);
    return s;
  }
  const line = { fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', width: '20', height: '20' };
  const appIcon = (app) =>
    app.id === 'email' ? svg('M3 5h18v14H3zM3 7l9 6 9-6', { ...line, width: '24', height: '24' }) : svg(ICONS[app.id], { fill: 'currentColor', width: '24', height: '24' });

  async function copy(value, button, field) {
    const was = button.textContent;
    try {
      await navigator.clipboard.writeText(value);
      button.textContent = 'Copied';
    } catch {
      // Without the clipboard, the text is left selected to copy by hand.
      field?.focus();
      field?.select?.();
      button.textContent = 'Press copy';
    }
    setTimeout(() => (button.textContent = was), 1600);
  }

  /** Fills `sheet` for what `d` describes. */
  function build(sheet, d) {
    const code = d.qr && el('div', { class: 'scan', hidden: true }, svg(d.qr.path, { fill: '#000' }, `0 0 ${d.qr.size} ${d.qr.size}`), el('p', {}, 'Scan with a phone’s camera, or in WeChat, to open the page there.'));
    const link = el('input', { type: 'text', readonly: true, value: d.url, 'aria-label': 'Link', onfocus: (e) => e.target.select() });
    const copyLink = el('button', { type: 'button', class: 'btn', onclick: () => copy(d.url, copyLink, link) }, 'Copy link');
    const showCode = code && el('button', { type: 'button', class: 'btn secondary square', 'aria-expanded': 'false', 'aria-label': 'QR code', title: 'QR code' }, svg('M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2M14 18v2M18 18h2v2h-2z', line));
    showCode?.addEventListener('click', () => {
      code.hidden = !code.hidden;
      showCode.setAttribute('aria-expanded', String(!code.hidden));
    });
    const thumb = d.pages[0] && el('img', { src: d.pages[0].src, alt: '' });
    const part = el('div', { class: 'part', id: `${sheet.id}-part`, 'aria-live': 'polite' });
    const apps = el(
      'div',
      { class: 'apps', role: 'group', 'aria-label': 'Share with' },
      ...APPS.map((app) => {
        const dot = el('span', { class: 'dot' }, appIcon(app));
        dot.style.background = app.color;
        const b = el('button', { type: 'button', 'aria-pressed': 'false', onclick: () => choose(app, b) }, dot, el('span', {}, app.name));
        return b;
      }),
    );
    const close = el('button', { type: 'button', class: 'close', 'aria-label': 'Close', onclick: () => sheet.hidePopover() }, svg('M18 6 6 18M6 6l12 12', { ...line, width: '22', height: '22' }));
    sheet.replaceChildren(el('section', {}, el('h2', {}, d.heading), el('div', { class: 'link' }, thumb ?? '', el('div', {}, el('strong', {}, d.title), link), showCode ?? '', copyLink), code ?? '', apps, part), close);

    let turn = 0;
    let shown = [];
    async function choose(app, button) {
      for (const b of apps.children) b.setAttribute('aria-pressed', String(b === button));
      turn++;
      apps.classList.add('small');
      const box = el('textarea', { rows: app.id === 'x' ? '2' : '4', 'aria-label': `Text for ${app.name}` });
      box.value = words(d, app);
      const copyText = el('button', { type: 'button', class: 'btn secondary', onclick: () => copy(box.value, copyText, box) }, 'Copy text');
      const open = app.open && el('a', { class: 'btn main', target: app.id === 'email' ? undefined : '_blank', rel: 'noopener' }, app.action);
      const point = () => open && (open.href = app.open(d, box.value));
      box.addEventListener('input', point);
      point();
      const strip = el('div', { class: 'pictures' });
      const actions = el('div', { class: 'row' });
      const more = el('div', { class: 'row' });
      const note = el('p', { class: 'note' }, app.hint);
      const sizes = app.sizes ?? [];
      const makes = sizes.length > 0 && d.pages.length > 0;
      const pick =
        makes && sizes.length > 1
          ? el('div', { class: 'row', role: 'group', 'aria-label': 'Shape' }, ...sizes.map((s) => {
              const b = el('button', { type: 'button', class: 'chip', 'aria-pressed': 'false', onclick: () => make(s) }, `${s.label}, ${s.w} × ${s.h}`);
              b.dataset.size = s.id;
              return b;
            }))
          : '';
      part.replaceChildren(el('h3', {}, app.name), pick, makes ? strip : '', box, actions, more, note);
      if (app.scan && code && !matchMedia('(pointer: coarse)').matches) {
        code.hidden = false;
        showCode.setAttribute('aria-expanded', 'true');
      }
      actions.append(...(open ? [open] : []), copyText);
      if (app.home) more.append(el('a', { class: 'btn secondary', href: app.home, target: '_blank', rel: 'noopener' }, `Go to ${app.name}`));
      if (d.film && app.max && app.id !== 'reddit') more.append(el('a', { class: 'btn secondary', href: d.film, download: `${d.file}.mp4` }, 'Save the film (MP4)'));
      if (app.pdf && !d.many && d.pages.length > 1) {
        const b = el('button', { type: 'button', class: 'btn secondary' }, 'Save as PDF');
        b.addEventListener('click', async () => {
          b.disabled = true;
          try {
            save(await pagesPdf(d), `${d.file}.pdf`);
          } catch {
            b.textContent = 'Couldn’t make the PDF';
          }
          b.disabled = false;
        });
        more.append(b);
        note.textContent += ' Add the PDF as a document to let people turn the pages in the post.';
      }
      part.scrollIntoView({ block: 'nearest' });
      if (makes) await make(sizes[0]);

      async function make(size) {
        const mine = ++turn;
        if (pick) for (const b of pick.children) b.setAttribute('aria-pressed', String(b.dataset.size === size.id));
        actions.querySelectorAll('[data-made]').forEach((b) => b.remove());
        for (const url of shown) URL.revokeObjectURL(url);
        shown = [];
        const count = plan(d, size, app.max).length;
        strip.replaceChildren(...Array.from({ length: Math.min(count, 4) }, () => {
          const blank = el('span', { class: 'blank' });
          blank.style.aspectRatio = `${size.w}/${size.h}`;
          return blank;
        }));
        let files;
        try {
          files = await pictures(d, app, size);
        } catch {
          if (mine === turn) strip.replaceChildren(el('p', { class: 'note' }, 'The pictures couldn’t be made in this browser.'));
          return;
        }
        if (mine !== turn) return;
        shown = files.map((f) => URL.createObjectURL(f));
        strip.tabIndex = 0;
        strip.setAttribute('role', 'group');
        strip.setAttribute('aria-label', files.length > 1 ? `The ${files.length} pictures, scrolls sideways` : 'The picture');
        strip.replaceChildren(...shown.map((url, i) => el('img', { src: url, alt: `Picture ${i + 1} of ${files.length}`, width: String(size.w), height: String(size.h) })));
        const many = files.length > 1 ? `${files.length} pictures` : 'picture';
        const main = open ? 'btn secondary' : 'btn main';
        const send = async () => {
          if (files.length === 1) return save(files[0], files[0].name);
          const parts = await Promise.all(files.map(async (f) => ({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) })));
          save(zip(parts), `${d.file}-${app.id}.zip`);
        };
        const buttons = [];
        // A phone hands the pictures straight to the app; the text goes along on the clipboard.
        if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files })) {
          buttons.push(el('button', { type: 'button', class: main, 'data-made': true, onclick: () => {
            navigator.clipboard?.writeText(box.value).catch(() => undefined);
            navigator.share({ files }).catch(() => undefined);
          } }, `Send ${many} to ${app.name}`));
          note.textContent = `Choose ${app.name} in the list your phone shows, then paste the text: it’s already copied. ${app.hint}`;
        }
        buttons.push(el('button', { type: 'button', class: buttons.length ? 'btn secondary' : main, 'data-made': true, onclick: send }, `Save ${many}`));
        if (open) copyText.before(...buttons);
        else actions.prepend(...buttons);
      }
    }
    // Drawn addresses are let go when the dialog closes, and it opens fresh next time.
    sheet.addEventListener('toggle', (e) => {
      if (e.newState === 'closed') {
        turn++;
        for (const url of shown) URL.revokeObjectURL(url);
        shown = [];
        part.replaceChildren();
        apps.classList.remove('small');
        for (const b of apps.children) b.setAttribute('aria-pressed', 'false');
      }
    });
  }

  /** A page's share data, with its picture addresses made absolute from that page's address. */
  function read(doc, base) {
    const script = doc.querySelector('script[data-share]');
    if (!script) return undefined;
    const d = JSON.parse(script.textContent);
    const at = (rel) => new URL(rel, base).href;
    return { ...d, pages: d.pages.map((p) => ({ ...p, src: at(p.src) })), ...(d.photo ? { photo: at(d.photo) } : {}), ...(d.film ? { film: at(d.film) } : {}) };
  }

  function open(d, id) {
    let sheet = document.getElementById(id);
    if (!sheet) {
      sheet = el('div', { class: 'sheet share', id, popover: 'auto', role: 'dialog', 'aria-label': d.heading });
      document.body.append(sheet);
      build(sheet, d);
    }
    sheet.showPopover();
  }

  const own = read(document, location.href);
  document.addEventListener('click', async (e) => {
    const b = e.target.closest?.('[data-share-open]');
    if (!b) return;
    if (b.tagName === 'BUTTON') {
      // In the slide view, the link opens at the slide being looked at.
      const at = own.slides && /^#[1-9]\d*$/.test(location.hash) && location.hash !== '#1' ? location.hash : '';
      document.getElementById('share')?.remove();
      open({ ...own, url: own.url + at }, 'share');
      return;
    }
    // On a card: the design's own page says what to share. If it can't be read, the link goes there.
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    try {
      const id = `share-${b.dataset.shareOpen}`;
      const base = new URL('.', b.href).href;
      const d = document.getElementById(id) ? {} : read(new DOMParser().parseFromString(await (await fetch(base)).text(), 'text/html'), base);
      if (!d) throw new Error('nothing to share');
      open(d, id);
    } catch {
      location.href = b.href;
    }
  });
  if (own && location.hash === '#share') open(own, 'share');
})();
