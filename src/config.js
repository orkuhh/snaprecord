import * as fs from 'node:fs';
import * as path from 'node:path';

const CONFIG_FILENAME = 'config.json';

function getConfigPath() {
  return path.resolve(process.cwd(), CONFIG_FILENAME);
}

export function ensureDirectoryExists(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

export function loadConfig() {
  const configPath = getConfigPath();
  let config;
  if (fs.existsSync(configPath)) {
    try {
      const raw = fs.readFileSync(configPath, 'utf8');
      config = JSON.parse(raw);
    } catch {
      config = undefined;
    }
  }

  if (!config) {
    config = {
      storagePath: path.resolve(process.cwd(), 'recordings'),
      settings: {
        framerate: 30,
        preset: 'veryfast',
        crf: 23,
      },
    };
    saveConfig(config);
  }

  return config;
}

export function saveConfig(config) {
  const configPath = getConfigPath();
  try {
    fs.writeFileSync(configPath, JSON.stringify(config, null, 2), 'utf8');
  } catch (err) {
    console.error('Failed to save config:', err);
  }
}

export function ensureStoragePath(config) {
  ensureDirectoryExists(config.storagePath);
}
