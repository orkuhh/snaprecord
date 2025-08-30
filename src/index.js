import * as path from 'node:path';
import * as fs from 'node:fs';
import { loadConfig, saveConfig, ensureStoragePath } from './config.js';
import { checkFfmpeg, recordScreenInteractive } from './ffmpeg.js';
import { ensureDirectoryExists, generateUniqueRecordingPath } from './utils.js';
import readline from 'node:readline';
import { setTimeout as delay } from 'node:timers/promises';

function printHeader() {
  console.clear();
  console.log('=== SnapRecord ===');
  console.log('Minimal console screen recorder (Bun + ffmpeg)');
  console.log('');
}

function printHelp() {
  console.log('Supported commands:');
  console.log('- start: Begin a new screen recording');
  console.log('- settings: Adjust recording settings (framerate, preset, quality)');
  console.log('- path: Change storage path for recordings');
  console.log('- show: Display current configuration');
  console.log('- exit: Quit SnapRecord');
  console.log('');
}

function printMenu() {
  console.log('[1] Start Recording');
  console.log('[2] Adjust Recording Settings');
  console.log('[3] Change Storage Path');
  console.log('[4] Show Current Settings');
  console.log('[5] Exit');
  console.log('');
}

function createRl() {
  return readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
}

async function prompt(rl, question) {
  return new Promise((resolve) => rl.question(question, resolve));
}

async function handleAdjustSettings(rl, config) {
  console.clear();
  console.log('Adjust Recording Settings');
  console.log('Press Enter to keep the current value.');
  console.log('');

  const current = config.settings;

  const frInput = await prompt(rl, `Frame rate (current: ${current.framerate}) => `);
  const prInput = await prompt(rl, `Preset (ultrafast, superfast, veryfast, faster, fast, medium, slow) (current: ${current.preset}) => `);
  const crfInput = await prompt(rl, `CRF quality 0(best)-51(worst) (current: ${current.crf}) => `);

  const next = { ...current };
  if (frInput.trim()) {
    const parsed = Number(frInput.trim());
    if (!Number.isNaN(parsed) && parsed > 0 && parsed <= 240) next.framerate = Math.floor(parsed);
  }
  if (prInput.trim()) next.preset = prInput.trim();
  if (crfInput.trim()) {
    const parsed = Number(crfInput.trim());
    if (!Number.isNaN(parsed) && parsed >= 0 && parsed <= 51) next.crf = Math.floor(parsed);
  }

  config.settings = next;
  saveConfig(config);
  console.log('');
  console.log('Settings updated.');
  await delay(900);
}

async function handleChangePath(rl, config) {
  console.clear();
  console.log('Change Storage Path');
  console.log('Provide an absolute or relative path. The folder will be created if missing.');
  console.log('');

  const input = await prompt(rl, `New path (current: ${config.storagePath}) => `);
  if (!input.trim()) return;

  const resolved = path.resolve(process.cwd(), input.trim());
  ensureDirectoryExists(resolved);
  config.storagePath = resolved;
  ensureStoragePath(config);
  saveConfig(config);

  console.log('');
  console.log(`Storage path set to: ${resolved}`);
  await delay(900);
}

function showConfig(config) {
  console.clear();
  console.log('Current Configuration');
  console.log('----------------------');
  console.log(`Storage Path: ${config.storagePath}`);
  console.log(`Framerate:    ${config.settings.framerate}`);
  console.log(`Preset:       ${config.settings.preset}`);
  console.log(`CRF:          ${config.settings.crf}`);
  console.log('');
}

async function handleStartRecording(config) {
  printHeader();
  console.log('Checking ffmpeg...');
  const ff = await checkFfmpeg();
  if (!ff.ok) {
    console.log('ffmpeg was not found on PATH. Please install ffmpeg and try again.');
    console.log('Windows: download a static build and add ffmpeg to PATH.');
    console.log('');
    await delay(2000);
    return;
  }

  ensureStoragePath(config);
  const outputPath = await generateUniqueRecordingPath(config.storagePath, '.mp4');

  await recordScreenInteractive(outputPath, config.settings);
}

async function main() {
  ensureDirectoryExists(path.resolve(process.cwd(), 'src'));
  const config = loadConfig();
  ensureStoragePath(config);

  while (true) {
    printHeader();
    printHelp();
    printMenu();

    const rl = createRl();
    const choice = (await prompt(rl, 'Select an option (1-5) or command: ')).trim().toLowerCase();
    rl.close();

    if (['1', 'start'].includes(choice)) {
      await handleStartRecording(config);
    } else if (['2', 'settings'].includes(choice)) {
      const rl2 = createRl();
      await handleAdjustSettings(rl2, config);
      rl2.close();
    } else if (['3', 'path'].includes(choice)) {
      const rl3 = createRl();
      await handleChangePath(rl3, config);
      rl3.close();
    } else if (['4', 'show'].includes(choice)) {
      showConfig(config);
      await delay(1400);
    } else if (['5', 'exit', 'quit', 'q'].includes(choice)) {
      console.log('Goodbye.');
      break;
    } else {
      console.log('Unknown option.');
      await delay(800);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
