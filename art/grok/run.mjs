// Runs Grok Build image jobs in parallel and collects the pictures.
//
//   node run.mjs <jobs.json> <outDir> [concurrency]
//
// Each job: { id, tool: 'image_gen' | 'image_edit', prompt, aspect?, image? }.
// Every job runs headless in its own empty folder with only the one image
// tool enabled, so Grok can do nothing else. Jobs whose picture already exists
// in outDir are skipped, so a rerun only does what is missing.
import { spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';

const [jobsFile, outDir, concurrency = '6'] = process.argv.slice(2);
const jobs = JSON.parse(readFileSync(jobsFile, 'utf8'));
const workRoot = join(tmpdir(), 'bbd-grok-jobs');
const sessionsRoot = join(homedir(), '.grok', 'sessions');
mkdirSync(outDir, { recursive: true });

const done = (id) => readdirSync(outDir).some((f) => f.startsWith(`${id}.`));

function imagesOf(sessionId) {
  for (const dir of readdirSync(sessionsRoot)) {
    const p = join(sessionsRoot, dir, sessionId, 'images');
    if (existsSync(p)) {
      return readdirSync(p)
        .filter((f) => /\.(jpe?g|png|webp)$/i.test(f))
        .map((f) => join(p, f))
        .sort((a, b) => statSync(a).mtimeMs - statSync(b).mtimeMs);
    }
  }
  return [];
}

function instruction(job) {
  const call =
    job.tool === 'image_edit'
      ? `Call image_edit exactly once, with image set to ["${job.image}"]`
      : `Call image_gen exactly once, with aspect_ratio "${job.aspect ?? '1:1'}"`;
  return `${call} and with exactly this prompt, word for word:\n\n${job.prompt}\n\nDo not call any other tool and do not change the prompt. Then stop and reply with the saved file path.`;
}

function runOne(job, attempt) {
  return new Promise((resolve) => {
    const cwd = join(workRoot, `${job.id}-${attempt}`);
    mkdirSync(cwd, { recursive: true });
    writeFileSync(join(cwd, 'prompt.txt'), instruction(job));
    const args = ['--prompt-file', join(cwd, 'prompt.txt'), '--tools', job.tool, '--output-format', 'json', '--no-memory', '--no-subagents', '--max-turns', '4'];
    const child = spawn('grok', args, { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (err += d));
    const timer = setTimeout(() => child.kill('SIGTERM'), 6 * 60 * 1000);
    child.on('close', (code) => {
      clearTimeout(timer);
      writeFileSync(join(cwd, 'out.json'), out);
      writeFileSync(join(cwd, 'err.txt'), err);
      let result = {};
      try {
        result = JSON.parse(out);
      } catch {}
      const images = result.session_id ? imagesOf(result.session_id) : [];
      if (images.length) {
        const src = images[images.length - 1];
        const dest = join(outDir, `${job.id}.${src.split('.').pop()}`);
        copyFileSync(src, dest);
        resolve({ ok: true, cost: result.total_cost_usd ?? 0 });
      } else {
        resolve({ ok: false, cost: result.total_cost_usd ?? 0, why: String(result.result ?? err ?? `exit ${code}`).slice(0, 240).replace(/\s+/g, ' ') });
      }
    });
  });
}

const queue = jobs.filter((job) => !done(job.id));
console.log(`${queue.length} of ${jobs.length} jobs to run`);
let cost = 0;
const failed = [];
async function worker() {
  while (queue.length) {
    const job = queue.shift();
    let r;
    for (let attempt = 1; attempt <= 2; attempt++) {
      r = await runOne(job, attempt);
      cost += r.cost;
      if (r.ok) break;
    }
    console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${job.id}${r.ok ? '' : `: ${r.why}`}`);
    if (!r.ok) failed.push(job.id);
  }
}
await Promise.all(Array.from({ length: Number(concurrency) }, worker));
console.log(`done; model cost $${cost.toFixed(3)}; failed: ${failed.length ? failed.join(', ') : 'none'}`);
