import argparse
import contextlib
import importlib
import os
import sys
import tempfile

from django.conf import settings
from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError


def find_crawler_dir():
    """The crawler sources: ../crawler in the repo checkout, ./crawler in the Docker image."""
    base = os.path.abspath(settings.BASE_DIR)
    for d in (os.path.join(os.path.dirname(base), 'crawler'), os.path.join(base, 'crawler')):
        if os.path.isfile(os.path.join(d, 'main.py')):
            return d
    raise CommandError("crawler sources not found (expected ../crawler or ./crawler)")


@contextlib.contextmanager
def crawler_imports(crawler_dir):
    """Make the crawler's bare-name imports resolve to crawler_dir, then undo it.

    The crawler's `utils` would otherwise be shadowed by (or shadow) backend/utils, so the
    crawler dir goes first on sys.path and any same-named modules are set aside only while
    importing; the crawler keeps its own references, the backend's modules are restored.
    This assumes the crawler only imports its own modules at top level (no in-function imports).
    """
    # The crawler's modules import each other by bare name (`import api`, `from utils import ...`)
    # and `utils` collides with backend/utils.
    names = [f[:-3] for f in os.listdir(crawler_dir) if f.endswith('.py') and f != '__init__.py']
    saved_path = list(sys.path)
    saved_modules = {n: sys.modules.pop(n) for n in names if n in sys.modules}
    sys.path.insert(0, crawler_dir)
    importlib.invalidate_caches()
    try:
        yield
    finally:
        for n in names:
            sys.modules.pop(n, None)
        sys.modules.update(saved_modules)
        sys.path[:] = saved_path


def load_crawler_main():
    """Import the crawler's main(args) without leaking its modules into the backend."""
    with crawler_imports(find_crawler_dir()):
        return importlib.import_module('main').main


class Command(BaseCommand):
    help = "Run the crawler, then update the semester mapping (same as updatesem)"

    def add_arguments(self, parser):
        parser.add_argument("--storage", required=True, help="directory to store crawled data")
        parser.add_argument(
            "-s", "--semester", default="",
            help="semester to crawl, e.g. 1132 (default: detect the current one)"
        )
        parser.add_argument("-f", "--force", action="store_true", help="force update database")

    def handle(self, *args, **options):
        crawler_main = load_crawler_main()
        with tempfile.TemporaryDirectory() as tmp:
            output = os.path.join(tmp, 'result.json')
            crawler_main(
                argparse.Namespace(
                    semester=options["semester"], storage=options["storage"], output=output
                )
            )
            # crawler main() swallows every exception, a missing/empty result means it failed
            if not os.path.isfile(output) or os.path.getsize(output) == 0:
                raise CommandError("Crawler failed (no result produced), see the log above")
            call_command('updatesem', output, force=options["force"])
