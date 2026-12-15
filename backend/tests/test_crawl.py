import json
import os
import sys
from types import SimpleNamespace

import pytest
from django.core.management import call_command
from django.core.management.base import CommandError

from simulation.management.commands import crawl as crawl_cmd
from simulation.models import SemesterCoursesMapping, SimCollect, SimCustomCourse

from .conftest import seed_collects as seed

pytestmark = pytest.mark.django_db


@pytest.fixture
def fake_crawler(monkeypatch):
    """Replace the crawler's main(); records its args, writes `result` unless it is None (= failure)."""
    fake = SimpleNamespace(
        calls=[],
        result={'semester': '1131', 'semesterDataFile': '1131/t/all.json', 'courseIds': []},
    )

    def main(args):
        fake.calls.append(args)
        if fake.result is not None:
            with open(args.output, 'w') as f:
                json.dump(fake.result, f)

    monkeypatch.setattr(crawl_cmd, 'load_crawler_main', lambda: main)
    return fake


def run(tmp_path, *args):
    call_command('crawl', '--storage', str(tmp_path), *args)


def test_creates_and_updates_mapping_and_passes_args(fake_crawler, tmp_path):
    SemesterCoursesMapping.objects.create(semester='1131', file='old.json')
    run(tmp_path, '-s', '1131')
    assert SemesterCoursesMapping.objects.get().file == '1131/t/all.json'
    assert (fake_crawler.calls[0].semester, fake_crawler.calls[0].storage) == ('1131', str(tmp_path))
    run(tmp_path)
    assert fake_crawler.calls[1].semester == ''  # crawler auto-detects


def test_storage_is_required():
    with pytest.raises(CommandError):
        call_command('crawl')


def test_vanished_courses_collects_deleted(fake_crawler, tmp_path, user, capsys):
    seed(user, '1131', 3)
    seed(user, '1122', 1)
    fake_crawler.result['courseIds'] = ['1131_0']
    run(tmp_path)
    assert set(SimCollect.objects.filter(semester='1131').values_list('course_id', flat=True)) == {'1131_0'}
    assert SimCollect.objects.filter(semester='1122').count() == 1
    assert 'delete courses:' in capsys.readouterr().out


def test_guard_aborts_without_force_and_proceeds_with_force(fake_crawler, tmp_path, user):
    seed(user, '1131', 21)
    with pytest.raises(CommandError):
        run(tmp_path)
    assert SimCollect.objects.count() == 21
    assert SemesterCoursesMapping.objects.count() == 0
    run(tmp_path, '-f')
    assert SimCollect.objects.count() == 0
    assert SemesterCoursesMapping.objects.count() == 1


def test_crawler_failure_raises_and_changes_nothing(fake_crawler, tmp_path, user):
    seed(user, '1131', 2)
    fake_crawler.result = None  # main() swallowed its error: no output file
    with pytest.raises(CommandError, match='Crawler failed'):
        run(tmp_path)
    assert SimCollect.objects.count() == 2
    assert SemesterCoursesMapping.objects.count() == 0
    assert not os.path.exists(fake_crawler.calls[0].output)  # temp file cleaned up on failure


def test_empty_result_file_counts_as_failure(monkeypatch, tmp_path, user):
    seed(user, '1131', 2)
    monkeypatch.setattr(
        crawl_cmd, 'load_crawler_main', lambda: lambda args: open(args.output, 'w').close()
    )
    with pytest.raises(CommandError, match='Crawler failed'):
        run(tmp_path)
    assert SimCollect.objects.count() == 2


def test_custom_courses_untouched(fake_crawler, tmp_path, user):
    custom = SimCustomCourse.objects.create(user=user, semester='1131', name='mine', time='3EF')
    seed(user, '1131', 25)
    run(tmp_path, '-f')
    assert SimCollect.objects.count() == 0
    assert SimCustomCourse.objects.filter(pk=custom.pk).exists()


def test_temp_file_removed(fake_crawler, tmp_path):
    run(tmp_path)
    assert not os.path.exists(fake_crawler.calls[0].output)


def test_loader_imports_real_crawler_without_clobbering_backend_utils():
    import utils.authentication  # backend's `utils` package
    backend_utils = sys.modules['utils']
    path_before = list(sys.path)
    main = crawl_cmd.load_crawler_main()
    assert callable(main)
    assert sys.modules['utils'] is backend_utils
    assert sys.path == path_before
    assert 'api' not in sys.modules and 'main' not in sys.modules
    # the crawler resolved its own `utils` (not backend's) while importing
    assert hasattr(main.__globals__['api'], '_NewOldTimeConvert')
