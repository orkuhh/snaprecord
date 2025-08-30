import * as fs from 'node:fs';
import * as path from 'node:path';

export function ensureDirectoryExists(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function randomId(length = 6) {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let out = '';
  for (let i = 0; i < length; i += 1) {
    const idx = Math.floor(Math.random() * alphabet.length);
    out += alphabet[idx];
  }
  return out;
}

export function generateRandomBaseName() {
  return `snap-${randomId(6)}`;
}

export async function generateUniqueRecordingPath(directory, extension = '.mp4') {
  ensureDirectoryExists(directory);

  let base = generateRandomBaseName();
  let candidate = path.join(directory, `${base}${extension}`);
  let tries = 0;

  while (fs.existsSync(candidate)) {
    tries += 1;
    if (tries > 50) {
      base = `snap-${Date.now()}`;
    } else {
      base = `${base}-${randomId(4)}`;
    }
    candidate = path.join(directory, `${base}${extension}`);
  }

  return candidate;
}
