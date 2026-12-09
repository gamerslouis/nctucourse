import fs from 'node:fs';
import path from 'node:path';

// Shared e2e fixtures (synthetic transcript, 1151 course data) used by the unit tests.
const fixtures = path.resolve(import.meta.dirname, '../../../e2e/fixtures');

export const loadTranscript = () =>
  fs.readFileSync(path.join(fixtures, 'transcripts', 'transcript.txt'), 'utf8');

export const loadCourseData = (sem = '1151') => {
  const dir = path.join(fixtures, 'course-data', sem);
  const [stamp] = fs.readdirSync(dir);
  return JSON.parse(fs.readFileSync(path.join(dir, stamp, 'all.json'), 'utf8'));
};
