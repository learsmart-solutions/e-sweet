// Frame-by-frame H.264 encode with WebCodecs + a minimal MP4 (faststart) muxer.
(() => {
  const u32 = (n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
  const u16 = (n) => [(n >>> 8) & 255, n & 255];
  const str = (s) => [...s].map((ch) => ch.charCodeAt(0));
  const flat = (parts) => { const out = []; for (const p of parts) { if (p instanceof Uint8Array) out.push(...p); else if (Array.isArray(p)) out.push(...p); } return out; };
  const box = (type, ...parts) => { const body = flat(parts); return [...u32(body.length + 8), ...str(type), ...body]; };
  const full = (type, v, f, ...parts) => box(type, [v, ...u32(f).slice(1)], ...parts);
  const MATRIX = [0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000].flatMap(u32);

  function moov({ w, h, fps, sizes, keys, avcC, offset }) {
    const n = sizes.length, ts = fps * 1000, dur = n * 1000, ms = Math.round(n / fps * 1000);
    const avc1 = box('avc1', [0, 0, 0, 0, 0, 0], u16(1), new Array(16).fill(0), u16(w), u16(h), u32(0x00480000), u32(0x00480000), u32(0), u16(1),
      new Array(32).fill(0), u16(0x18), u16(0xffff), box('avcC', avcC), box('pasp', u32(1), u32(1)));
    const stbl = box('stbl',
      full('stsd', 0, 0, u32(1), avc1),
      full('stts', 0, 0, u32(1), u32(n), u32(1000)),
      full('stss', 0, 0, u32(keys.length), ...keys.map((k) => u32(k + 1))),
      full('stsc', 0, 0, u32(1), u32(1), u32(n), u32(1)),
      full('stsz', 0, 0, u32(0), u32(n), ...sizes.map(u32)),
      full('stco', 0, 0, u32(1), u32(offset)));
    const minf = box('minf', full('vmhd', 0, 1, u16(0), u16(0), u16(0), u16(0)),
      box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))), stbl);
    const mdia = box('mdia', full('mdhd', 0, 0, u32(0), u32(0), u32(ts), u32(dur), u16(0x55c4), u16(0)),
      full('hdlr', 0, 0, u32(0), str('vide'), new Array(12).fill(0), str('VideoHandler'), [0]), minf);
    const tkhd = full('tkhd', 0, 3, u32(0), u32(0), u32(1), u32(0), u32(ms), new Array(8).fill(0), u16(0), u16(0), u16(0), u16(0), MATRIX, u32(w << 16), u32(h << 16));
    const mvhd = full('mvhd', 0, 0, u32(0), u32(0), u32(1000), u32(ms), u32(0x10000), u16(0x100), new Array(10).fill(0), MATRIX, new Array(24).fill(0), u32(2));
    return box('moov', mvhd, box('trak', tkhd, mdia));
  }

  window.encodeVideo = async ({ name, fps = 30, duration, bitrate = 32e6, onProgress }) => {
    const w = c.width, h = c.height, frames = Math.round(duration * fps);
    let codec = null;
    for (const cand of ['avc1.640033', 'avc1.4d0033', 'avc1.640034']) {
      const cfg = { codec: cand, width: w, height: h, bitrate, framerate: fps, avc: { format: 'avc' }, bitrateMode: 'variable' };
      try { if ((await VideoEncoder.isConfigSupported(cfg)).supported) { codec = cfg; break; } } catch (e) {}
    }
    if (!codec) throw new Error('no H.264 encoder for ' + w + 'x' + h);
    const chunks = []; let avcC = null, err = null;
    const enc = new VideoEncoder({
      output: (chunk, meta) => { if (meta?.decoderConfig?.description && !avcC) avcC = new Uint8Array(meta.decoderConfig.description);
        const b = new Uint8Array(chunk.byteLength); chunk.copyTo(b); chunks.push({ b, key: chunk.type === 'key', ts: chunk.timestamp }); },
      error: (e) => { err = e; },
    });
    enc.configure(codec);
    for (let i = 0; i < frames; i++) {
      if (err) throw err;
      draw(i / fps);
      const vf = new VideoFrame(c, { timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps) });
      enc.encode(vf, { keyFrame: i % (fps * 2) === 0 }); vf.close();
      while (enc.encodeQueueSize > 4) await new Promise((r) => setTimeout(r, 5));
      onProgress?.(i + 1, frames);
    }
    await enc.flush(); enc.close();
    if (err) throw err;
    for (let i = 1; i < chunks.length; i++) if (chunks[i].ts < chunks[i - 1].ts) throw new Error('reordered frames (B-frames) not supported by this muxer');
    const sizes = chunks.map((k) => k.b.length), keys = chunks.map((k, i) => k.key ? i : -1).filter((i) => i >= 0);
    const ftyp = box('ftyp', str('isom'), u32(512), str('isom'), str('iso2'), str('avc1'), str('mp41'));
    const dataLen = sizes.reduce((a, b) => a + b, 0);
    let mv = moov({ w, h, fps, sizes, keys, avcC, offset: 0 });
    mv = moov({ w, h, fps, sizes, keys, avcC, offset: ftyp.length + mv.length + 8 });
    const head = new Uint8Array([...ftyp, ...mv, ...u32(dataLen + 8), ...str('mdat')]);
    const blob = new Blob([head, ...chunks.map((k) => k.b)], { type: 'video/mp4' });
    const res = await fetch('/upload/' + name, { method: 'POST', body: blob });
    return { codec: codec.codec, frames, bytes: blob.size, saved: await res.text() };
  };

  window.renderAll = async (tods, opts = {}) => {
    window.job = { status: 'running', log: [] };
    try {
      for (const tod of tods) {
        setTod(tod);
        const t0 = performance.now();
        const name = opts.nameFor ? opts.nameFor(tod) : `esweet-intro-${tod}.mp4`;
        const r = await encodeVideo({ name, duration: DURATION, ...opts,
          onProgress: (i, n) => { window.job.progress = `${tod} ${i}/${n}`; document.getElementById('s').textContent = window.job.progress; } });
        window.job.log.push({ tod, ...r, secs: ((performance.now() - t0) / 1000).toFixed(1) });
      }
      window.job.status = 'done';
    } catch (e) { window.job.status = 'error'; window.job.error = String(e && e.stack || e); }
    return window.job;
  };
})();
