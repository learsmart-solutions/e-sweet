// Contact sheet for checking frames: sheet([[tod, t], ...]) draws up to 16 frames in a 4x4 grid.
window.sheet = (list) => {
  const cw = c.width / 4, ch = c.height / 4;
  const sh = document.createElement('canvas'); sh.width = c.width; sh.height = c.height; const x = sh.getContext('2d');
  const cur = TOD;
  list.forEach(([tod, t], i) => {
    setTod(tod); draw(t);
    x.drawImage(c, (i % 4) * cw, Math.floor(i / 4) * ch, cw, ch);
    x.fillStyle = '#0f0'; x.font = `${Math.round(cw / 14)}px monospace`;
    x.fillText(`${tod} ${t}`, (i % 4) * cw + 4, Math.floor(i / 4) * ch + cw / 12);
  });
  setTod(cur);
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(sh, 0, 0);
  return 'ok';
};
