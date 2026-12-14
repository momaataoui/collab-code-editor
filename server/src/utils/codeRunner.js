import { spawn } from 'child_process';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';

/**
 * Executes user-submitted code in an isolated temporary directory with a
 * sanitized environment, strict execution timeout (5s), and output size cap.
 */
const TIMEOUT_MS = 5000;
const MAX_OUTPUT_CHARS = 16_000;

function sanitizeEnv() {
  // Ne transmet pas les secrets (.env : JWT_SECRET, MONGODB_URI) aux processus exécutés
  const env = {};
  if (process.env.PATH) env.PATH = process.env.PATH;
  if (process.env.Path) env.Path = process.env.Path;
  if (process.env.SystemRoot) env.SystemRoot = process.env.SystemRoot;
  if (process.env.TEMP) env.TEMP = process.env.TEMP;
  if (process.env.TMP) env.TMP = process.env.TMP;
  return env;
}

/**
 * Runs a single command with stdout/stderr capture and timeout enforcement.
 */
function runProcess(command, args, cwd) {
  return new Promise((resolve) => {
    const start = Date.now();
    const child = spawn(command, args, {
      cwd,
      env: sanitizeEnv(),
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });

    let stdout = '';
    let stderr = '';
    let timedOut = false;

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill();
    }, TIMEOUT_MS);

    child.stdout.on('data', (chunk) => {
      if (stdout.length < MAX_OUTPUT_CHARS) {
        stdout += chunk.toString('utf8').slice(0, MAX_OUTPUT_CHARS - stdout.length);
      }
    });

    child.stderr.on('data', (chunk) => {
      if (stderr.length < MAX_OUTPUT_CHARS) {
        stderr += chunk.toString('utf8').slice(0, MAX_OUTPUT_CHARS - stderr.length);
      }
    });

    child.on('error', (err) => {
      clearTimeout(timer);
      resolve({
        stdout,
        stderr: err.message,
        exitCode: 1,
        timedOut: false,
        durationMs: Date.now() - start,
      });
    });

    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({
        stdout,
        stderr: timedOut ? `${stderr}\nTemps limite dépassé (${TIMEOUT_MS / 1000}s)`.trim() : stderr,
        exitCode: timedOut ? 124 : code ?? 0,
        timedOut,
        durationMs: Date.now() - start,
      });
    });
  });
}

/**
 * Runs JavaScript, Python, or Java source code in a temporary directory
 * and returns `{ stdout, stderr, exitCode, timedOut, durationMs }`.
 */
export async function executeCode(language, code) {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'collab-run-'));
  try {
    if (language === 'javascript') {
      const filePath = path.join(tempDir, 'main.mjs');
      await fs.writeFile(filePath, code, 'utf8');
      return await runProcess(process.execPath, [filePath], tempDir);
    }

    if (language === 'python') {
      const filePath = path.join(tempDir, 'main.py');
      await fs.writeFile(filePath, code, 'utf8');
      return await runProcess('python', [filePath], tempDir);
    }

    if (language === 'java') {
      const match = code.match(/public\s+class\s+([A-Za-z_]\w*)/);
      const className = match ? match[1] : 'Main';
      const filePath = path.join(tempDir, `${className}.java`);
      await fs.writeFile(filePath, code, 'utf8');

      const compileResult = await runProcess('javac', [filePath], tempDir);
      if (compileResult.exitCode !== 0) {
        return compileResult;
      }
      return await runProcess('java', ['-cp', tempDir, className], tempDir);
    }

    return {
      stdout: '',
      stderr: `Langage non supporté : ${language}`,
      exitCode: 1,
      timedOut: false,
      durationMs: 0,
    };
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true });
  }
}
