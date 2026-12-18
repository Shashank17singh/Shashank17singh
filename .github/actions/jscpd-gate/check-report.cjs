const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const report = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const exception = JSON.parse(readFileSync(join(__dirname, 'exception.json'), 'utf8'));
const totals = report.statistics.total;
if (!Number.isInteger(totals.sources) || totals.sources <= 0 || totals.clones !== report.duplicates.length) {
  throw new Error('Incomplete or inconsistent jscpd report');
}

const repository = (process.env.GITHUB_REPOSITORY || '').toLowerCase();
const location = (file) => [file.name.replaceAll('\\', '/'), file.start, file.end].join(':');
const expected = exception.locations.map((file) => [file.path, file.start, file.end].join(':')).sort();
let accepted = false;
let unaccepted = 0;

for (const duplicate of report.duplicates) {
  const locations = [location(duplicate.firstFile), location(duplicate.secondFile)].sort();
  const matchingLocation = locations.every((value, index) => value === expected[index]);
  const hash = createHash('sha256').update(duplicate.fragment.replaceAll('\r\n', '\n')).digest('hex');
  if (!accepted && repository === exception.repository && duplicate.format === exception.format &&
      matchingLocation && hash === exception.fragment_sha256) {
    accepted = true;
  } else {
    unaccepted += 1;
    console.error('Unaccepted duplicate: %s and %s', ...locations);
  }
}

console.log('%d files scanned, %d accepted, %d unaccepted', totals.sources, Number(accepted), unaccepted);
process.exitCode = unaccepted ? 1 : 0;
