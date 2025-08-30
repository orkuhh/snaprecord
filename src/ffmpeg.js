import { spawn } from 'bun';
import * as path from 'node:path';
import readline from 'node:readline';

export async function checkFfmpeg() {
  try {
    const proc = spawn(['ffmpeg', '-version'], { stdout: 'pipe', stderr: 'pipe' });
    await proc.exited;
    const ok = proc.exitCode === 0;
    let version = '';
    try {
      const text = await new Response(proc.stdout).text();
      version = text.split('\n')[0] || '';
    } catch {}
    return { ok, version };
  } catch {
    return { ok: false, version: '' };
  }
}

function buildFfmpegArgs(outputPath, settings) {
  const { framerate, preset, crf } = settings;

  const args = [
    '-hide_banner',
    '-loglevel', 'info',
    '-y',
    '-f', 'gdigrab',
    '-framerate', String(framerate ?? 30),
    '-i', 'desktop',
    '-vcodec', 'libx264',
    '-preset', String(preset ?? 'veryfast'),
    '-crf', String(crf ?? 23),
    '-pix_fmt', 'yuv420p',
    '-movflags', 'frag_keyframe+empty_moov',
    outputPath,
  ];

  return args;
}

function parseFfmpegProgressLine(line) {
  // Example progress lines contain tokens like: frame=  849 fps= 29 q=29.0 size= 768KiB time=00:00:28.23 bitrate= 222.9kbits/s speed=0.96x
  const info = {};
  const pairs = line.split(/\s+/).filter(Boolean);
  for (const token of pairs) {
    const [k, vRaw] = token.split('=');
    if (!k || vRaw == null) continue;
    const v = vRaw.trim();
    if (k === 'frame') info.frame = Number(v);
    if (k === 'fps') info.fps = Number(v);
    if (k === 'q') info.q = Number(v);
    if (k === 'size') info.size = v;
    if (k === 'time') info.time = v;
    if (k === 'bitrate') info.bitrate = v;
    if (k === 'speed') info.speed = v;
  }
  return info;
}

function renderStatusHeader(outputPath) {
  console.clear();
  console.log('Recording... Press q to stop.');
  console.log(outputPath);
  console.log('');
}

function renderStatusLine(state) {
  const { frame, fps, time, size, bitrate, speed } = state;
  const parts = [];
  if (frame != null) parts.push(`frame: ${frame}`);
  if (fps != null) parts.push(`fps: ${fps}`);
  if (time) parts.push(`time: ${time}`);
  if (size) parts.push(`size: ${size}`);
  if (bitrate) parts.push(`bitrate: ${bitrate}`);
  if (speed) parts.push(`speed: ${speed}`);
  process.stdout.write(`\r${parts.join('   ')}`);
}

export async function recordScreenInteractive(outputPath, settings) {
  const args = buildFfmpegArgs(outputPath, settings);

  renderStatusHeader(outputPath);

  const proc = spawn(['ffmpeg', ...args], {
    stdin: 'pipe',
    stdout: 'pipe',
    stderr: 'pipe',
  });

  let stopping = false;

  async function sendQuit() {
    if (stopping) return;
    stopping = true;
    process.stdout.write('\nStopping...');
    try { proc.kill('SIGINT'); } catch {}
    setTimeout(() => {
      try { if (proc.exitCode == null) proc.kill('SIGTERM'); } catch {}
    }, 1000);
    setTimeout(() => {
      try { if (proc.exitCode == null) proc.kill(); } catch {}
    }, 2000);
  }

  readline.emitKeypressEvents(process.stdin);
  const canUseRaw = process.stdin.isTTY && typeof process.stdin.setRawMode === 'function';
  if (canUseRaw) {
    process.stdin.setRawMode(true);
    process.stdin.resume();
  }

  const onKeypress = (_str, key) => {
    if (!key) return;
    if (key.ctrl && key.name === 'c') { sendQuit(); return; }
    if (key.name === 'q' || key.sequence === 'q' || key.name === 'enter') { sendQuit(); }
  };

  const onData = (buf) => {
    const s = buf.toString();
    if (s.includes('q') || s.includes('\r') || s.includes('\n')) sendQuit();
  };

  let rl;
  if (!canUseRaw) {
    rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl.on('line', () => sendQuit());
  }

  process.stdin.on('keypress', onKeypress);
  process.stdin.on('data', onData);
  process.on('SIGINT', sendQuit);

  // Parse stderr for progress
  const decoder = new TextDecoder();
  const progressState = {};
  (async () => {
    const reader = proc.stderr.getReader();
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done || !value) break;
        const chunk = decoder.decode(value);
        for (const rawLine of chunk.split(/\r?\n/)) {
          if (!rawLine) continue;
          if (rawLine.includes('frame=') && rawLine.includes('time=')) {
            const info = parseFfmpegProgressLine(rawLine.replace(/\s+/g, ' ').trim());
            Object.assign(progressState, info);
            renderStatusLine(progressState);
          }
        }
      }
    } catch {}
    try { reader.releaseLock(); } catch {}
  })();

  await proc.exited;

  process.stdin.off('keypress', onKeypress);
  process.stdin.off('data', onData);
  process.off('SIGINT', sendQuit);
  if (canUseRaw) {
    try { process.stdin.setRawMode(false); } catch {}
    try { process.stdin.pause(); } catch {}
  }
  if (rl) {
    try { rl.close(); } catch {}
  }

  process.stdout.write('\n');
  if (proc.exitCode === 0) {
    console.log('Recording saved to:', outputPath);
  } else {
    console.log('Recording ended with exit code:', proc.exitCode);
  }

  await new Promise((r) => setTimeout(r, 800));
}
