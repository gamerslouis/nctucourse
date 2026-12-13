# E2E fixtures

## course-data/

Real NYCU course data for semester `1151`, produced by the repo's crawler:

    cd crawler && uv run --project ../backend python main.py -s 1151

- Crawled: 2026-12-08 (timestamp dir `2026-12-08-00-12-44`), 3419 courses, `all.json` ~1.5 MB (committed uncompressed).
- `course-data/1151/<timestamp>/all.json` is the file served by the static course server.
- `course-data/result-1151.json` is the crawler `result.json` (semester, semesterDataFile, courseIds) fed to `manage.py updatesem`.

The test suite never hits the real NYCU API. To refresh, see `e2e/README.md`.

## transcripts/

Synthetic GPA transcript text used by the GPA scenario (hand-computed expected values are documented in the tests).
