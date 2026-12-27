// Browser video capture. The player supplies a read-only picture and its audio output.
'use strict';

function recordSurface(source, colours) {
  const layer = (width, height) => Object.assign(document.createElement('canvas'), { width, height });
  const scale = 4, width = source.width * scale, height = source.height * scale;
  const canvas = layer(width, height), ctx = canvas.getContext('2d', { alpha: false });
  const soft = layer(source.width, source.height), tone = soft.getContext('2d', { alpha: false });

  // Bake the TV glass once. Each recorded frame only needs to composite it.
  const overlay = layer(width, height), glass = overlay.getContext('2d');
  const strip = layer(1, scale), line = strip.getContext('2d');
  const scan = line.createLinearGradient(0, 0, 0, scale);
  scan.addColorStop(0, '#0000');
  scan.addColorStop(.55, '#0000');
  scan.addColorStop(.8, '#0005');
  scan.addColorStop(1, '#0000');
  line.fillStyle = scan;
  line.fillRect(0, 0, 1, scale);
  glass.fillStyle = glass.createPattern(strip, 'repeat');
  glass.fillRect(0, 0, width, height);
  glass.translate(width / 2, height / 2);
  glass.scale(width / Math.SQRT2, height / Math.SQRT2);
  const vignette = glass.createRadialGradient(0, 0, 0, 0, 0, 1);
  vignette.addColorStop(0, '#0000');
  vignette.addColorStop(.62, '#0000');
  vignette.addColorStop(1, '#0006');
  glass.fillStyle = vignette;
  glass.fillRect(-1, -1, 2, 2);

  // Safari can smooth the upscale even on versions without Canvas 2D filters.
  const nativeFilter = 'filter' in tone;
  if (nativeFilter) {
    tone.globalCompositeOperation = 'copy';
    tone.filter = 'blur(.22px) saturate(1.1) brightness(1.12)';
  }
  const picture = nativeFilter ? null : tone.createImageData(source.width, source.height);
  const ink = picture && new Uint32Array(picture.data.buffer);
  const tvColours = picture && colours.map(c => {
    const r = c & 255, g = c >>> 8 & 255, b = c >>> 16 & 255;
    const luma = r * .213 + g * .715 + b * .072;
    const lit = v => Math.max(0, Math.min(255, Math.round((v * 1.1 - luma * .1) * 1.12)));
    return 0xFF000000 | lit(b) << 16 | lit(g) << 8 | lit(r);
  });

  return {
    canvas,
    draw(tv, screen) {
      ctx.imageSmoothingEnabled = tv;
      if (!tv) {
        ctx.drawImage(source, 0, 0, width, height);
        return;
      }
      if (nativeFilter) tone.drawImage(source, 0, 0);
      else {
        for (let i = 0; i < screen.length; i++) ink[i] = tvColours[screen[i]];
        tone.putImageData(picture, 0, 0);
      }
      ctx.drawImage(soft, 0, 0, width, height);
      ctx.drawImage(overlay, 0, 0);
    },
  };
}

function createPageRecorder({ canvas, colours, screen, filtered, getAudio, menuOpen, freeze }) {
  const button = $('record'), dialog = $('record-preview'), video = $('record-video');
  const label = $('record-label'), time = $('record-time'), dot = $('record-dot');
  const status = $('record-status'), note = $('record-note');
  const save = $('record-save'), share = $('record-share');
  const Context = window.AudioContext || window.webkitAudioContext;
  const Recorder = window.MediaRecorder;
  const candidates = [
    'video/mp4;codecs=avc1.424028,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2',
    'video/webm;codecs=vp8,opus', 'video/webm;codecs=vp9,opus', 'video/webm',
  ];
  const reason = typeof canvas.captureStream !== 'function' ? 'Canvas capture is unavailable.' :
    typeof Context?.prototype.createMediaStreamDestination !== 'function' ? 'Game audio capture is unavailable.' :
      typeof Recorder?.isTypeSupported !== 'function' ? 'This browser has no video recorder.' : '';
  const formats = reason ? [] : candidates.filter(type => Recorder.isTypeSupported(type));
  let available = true;
  if (formats.length) {
    button.hidden = $('record-key').hidden = $('record-key-label').hidden = false;
  } else unavailable(reason || 'This browser cannot record MP4 or WebM.');

  function unavailable(message) {
    available = false;
    button.hidden = $('record-key').hidden = $('record-key-label').hidden = true;
    $('record-unavailable').hidden = false;
    $('record-unavailable').textContent = message;
  }

  const LIMIT = 10 * 60 * 1000;
  let session, clip, previewOpen = false;

  function ui(mode) {
    const running = mode === 'recording';
    button.dataset.state = mode;
    button.disabled = mode === 'starting' || mode === 'stopping';
    label.textContent = {
      idle: 'Record', starting: 'Starting…', recording: 'Stop', stopping: 'Finishing…', preview: 'Review recording',
    }[mode];
    dot.hidden = time.hidden = !running;
    button.setAttribute('aria-label', running ? 'Stop recording' : label.textContent);
  }

  function frame() {
    if (session?.phase !== 'recording') return 0;
    const before = performance.now();
    session.surface.draw(filtered(), screen());
    return performance.now() - before;
  }

  function clearClock(active) {
    clearTimeout(active.deadline);
    clearInterval(active.clock);
  }

  function release(active) {
    clearClock(active);
    clearTimeout(active.unlock);
    clearTimeout(active.flush);
    if (active.recorder) {
      active.recorder.ondataavailable = active.recorder.onstop = active.recorder.onerror = null;
      try { if (active.recorder.state !== 'inactive') active.recorder.stop(); } catch (e) {}
    }
    try { if (active.connected) active.output.disconnect(active.destination); } catch (e) {}
    for (const track of active.tracks) {
      track.onended = null;
      track.stop();
    }
  }

  function showPreview() {
    if (!clip || previewOpen || document.hidden || menuOpen()) return;
    freeze();
    dialog.showModal();
    previewOpen = true;
    clip.reveal = false;
    save.focus();
  }

  function closePreview() {
    if (!previewOpen) return;
    previewOpen = false;
    video.pause();
    dialog.close();
    freeze();
    canvas.focus({ preventScroll: true });
  }

  function discard() {
    if (!clip) return;
    closePreview();
    URL.revokeObjectURL(clip.url);
    video.removeAttribute('src');
    video.load();
    save.removeAttribute('href');
    share.hidden = true;
    clip = null;
    status.textContent = '';
    ui('idle');
  }

  function finish(active) {
    if (session !== active) return;
    session = null;
    release(active);
    if (!active.chunks.length) {
      status.textContent = active.message || 'No video was captured.';
      ui('idle');
      return;
    }
    const type = (active.recorder.mimeType || active.chunks[0].type || active.format).split(';')[0];
    const extension = type === 'video/mp4' ? 'mp4' : 'webm';
    const date = active.date.toISOString().slice(0, 19).replace(/:/g, '-');
    const name = 'spelunky2nes-' + date + '.' + extension;
    const blob = new Blob(active.chunks, { type });
    const file = typeof File === 'function' ? new File([blob], name, { type }) : null;
    clip = { url: URL.createObjectURL(blob), file, reveal: document.hidden };
    video.src = save.href = clip.url;
    save.download = name;
    share.hidden = true;
    try {
      share.hidden = !(file && typeof navigator.share === 'function' && navigator.canShare?.({ files: [file] }));
    } catch (e) {}
    note.textContent = active.message;
    status.textContent = active.message;
    ui('preview');
    showPreview();
  }

  function stop(message = '') {
    const active = session;
    if (!active || active.phase === 'stopping') return;
    active.message = message;
    if (active.phase === 'starting') {
      finish(active);
      return;
    }
    active.phase = 'stopping';
    ui('stopping');
    clearClock(active);
    active.flush = setTimeout(() => finish(active), 4000);
    try { if (active.recorder.state !== 'inactive') active.recorder.stop(); }
    catch (e) { finish(active); }
  }

  function encode(active, stream) {
    // A browser may recognise a codec that cannot start at this resolution.
    for (const format of formats) {
      try {
        const enc = new Recorder(stream, { mimeType: format, videoBitsPerSecond: 3000000, audioBitsPerSecond: 96000 });
        active.recorder = enc;
        active.format = format;
        enc.ondataavailable = e => {
          if (session === active && active.recorder === enc && e.data.size) active.chunks.push(e.data);
        };
        enc.onstop = () => { if (active.recorder === enc) finish(active); };
        enc.onerror = () => { if (active.recorder === enc) stop('The browser ended the recording.'); };
        enc.start(1000);
        return;
      } catch (e) {}
    }
    const message = 'The browser could not start an MP4 or WebM encoder.';
    unavailable(message);
    throw Error(message);
  }

  async function begin() {
    const active = { phase: 'starting', tracks: [], chunks: [], date: new Date(), message: '' };
    session = active;
    ui('starting');
    status.textContent = '';
    canvas.focus({ preventScroll: true });
    try {
      const { audio, output, ready } = getAudio();
      if (!audio || !output) throw Error('Game audio is unavailable.');
      if (audio.state !== 'running') {
        active.unlock = setTimeout(() => stop('Sound could not start. Use a game control, then try Record again.'), 4000);
        await ready;
        if (session !== active) return;
        clearTimeout(active.unlock);
        if (audio.state !== 'running') throw Error('Sound could not start. Use a game control, then try Record again.');
      }
      active.output = output;
      active.surface = recordSurface(canvas, colours);
      const stream = active.surface.canvas.captureStream(60);
      active.tracks.push(...stream.getVideoTracks());
      active.destination = audio.createMediaStreamDestination();
      const tracks = active.destination.stream.getAudioTracks();
      active.tracks.push(...tracks);
      if (!stream.getVideoTracks().length || !tracks.length) throw Error('The browser could not capture the game picture and sound.');
      for (const track of tracks) stream.addTrack(track);
      output.connect(active.destination);
      active.connected = true;
      encode(active, stream);
      for (const track of active.tracks) track.onended = () => stop('The capture stream ended.');
      active.phase = 'recording';
      active.since = performance.now();
      time.textContent = '0:00';
      ui('recording');
      active.deadline = setTimeout(() => stop('The 10-minute recording limit was reached.'), LIMIT);
      active.clock = setInterval(() => {
        const elapsed = Math.floor((performance.now() - active.since) / 1000);
        time.textContent = Math.floor(elapsed / 60) + ':' + String(elapsed % 60).padStart(2, '0');
      }, 250);
      frame();
    } catch (error) {
      if (session === active) {
        active.message = error.message || 'Recording could not start.';
        finish(active);
      }
    }
  }

  function toggle() {
    if (!available || document.hidden || menuOpen()) return;
    if (session?.phase === 'recording') stop();
    else if (clip) showPreview();
    else if (!session) begin();
  }

  button.onclick = toggle;
  dialog.oncancel = e => { e.preventDefault(); closePreview(); };
  $('record-close').onclick = closePreview;
  $('record-discard').onclick = discard;
  share.onclick = async () => {
    const sharing = clip;
    try { await navigator.share({ files: [sharing.file] }); }
    catch (e) { if (clip === sharing && e.name !== 'AbortError') note.textContent = 'Sharing failed. Save video to keep the file.'; }
  };

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop('Recording stopped when the tab was hidden.');
    else if (clip?.reveal) showPreview();
  });
  addEventListener('pagehide', () => {
    if (session) {
      const active = session;
      session = null;
      release(active);
      ui('idle');
    }
    discard();
  });
  ui('idle');
  return { frame, toggle, get available() { return available; }, get previewOpen() { return previewOpen; } };
}
