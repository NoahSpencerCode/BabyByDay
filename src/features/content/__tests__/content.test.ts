/// <reference types="jest" />
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { GUIDE_IDS, type Guide, type WeekContent } from '../types';
import { validateGuide, validateWeek } from '../validate';

const ROOT = join(__dirname, '../../../../content');
const read = <T>(path: string): T => JSON.parse(readFileSync(path, 'utf8')) as T;
const weekFiles = readdirSync(join(ROOT, 'weeks')).filter((f) => f.endsWith('.json')).sort();
const guideFiles = readdirSync(join(ROOT, 'care')).filter((f) => f.endsWith('.json')).sort();

describe('health content', () => {
  it('has every week and guide', () => {
    expect(weekFiles).toEqual(Array.from({ length: 42 }, (_, i) => `week-${String(i + 1).padStart(2, '0')}.json`));
    expect(guideFiles).toEqual([...GUIDE_IDS].sort().map((id) => `${id}.json`));
  });

  // Named by file, so a writer can check one: npx jest src/features/content -t "week-05.json"
  for (const file of weekFiles) {
    it(`${file} is complete and sourced`, () => {
      const week = Number(file.match(/week-(\d+)\.json/)?.[1]);
      expect(validateWeek(read<WeekContent>(join(ROOT, 'weeks', file)), week)).toEqual([]);
    });
  }

  for (const file of guideFiles) {
    it(`${file} is complete and sourced`, () => {
      expect(validateGuide(read<Guide>(join(ROOT, 'care', file)), file.replace(/\.json$/, ''))).toEqual([]);
    });
  }

  it('never repeats a myth', () => {
    const myths = weekFiles.map((f) => read<WeekContent>(join(ROOT, 'weeks', f)).myth?.myth.toLowerCase().replace(/[^a-z ]/g, ''));
    expect(new Set(myths).size).toBe(myths.length);
  });
});
