import json

import pytest
from django.core.management import call_command
from django.core.management.base import CommandError

from simulation.models import SemesterCoursesMapping, SimCollect

pytestmark = pytest.mark.django_db


@pytest.fixture
def crawl(tmp_path):
    def make(semester='1131', file='1131.json', ids=()):
        p = tmp_path / 'in.json'
        p.write_text(json.dumps({'semester': semester, 'semesterDataFile': file, 'courseIds': list(ids)}))
        return str(p)
    return make


def seed(user, sem, n):
    for i in range(n):
        SimCollect.objects.create(user=user, course_id=f'{sem}_{i}', semester=sem)


def test_creates_mapping(crawl):
    call_command('updatesem', crawl())
    assert SemesterCoursesMapping.objects.get().file == '1131.json'


def test_updates_existing_mapping(crawl):
    SemesterCoursesMapping.objects.create(semester='1131', file='old.json')
    call_command('updatesem', crawl(file='new.json'))
    assert SemesterCoursesMapping.objects.get().file == 'new.json'


def test_deletes_stale_collects_only_in_same_semester(crawl, user, other_user):
    seed(user, '1131', 3)
    seed(other_user, '1131', 3)
    seed(user, '1122', 2)
    call_command('updatesem', crawl(ids=['1131_0']))
    left = set(SimCollect.objects.filter(semester='1131').values_list('user__username', 'course_id'))
    assert left == {('alice', '1131_0'), ('bob', '1131_0')}
    assert SimCollect.objects.filter(semester='1122').count() == 2


def test_abort_when_more_than_20_deletions_without_force(crawl, user):
    seed(user, '1131', 21)
    with pytest.raises(CommandError):
        call_command('updatesem', crawl(ids=[]))
    assert SimCollect.objects.count() == 21
    # transaction rolled back: mapping not persisted either
    assert SemesterCoursesMapping.objects.count() == 0


def test_exactly_20_deletions_allowed_and_force(crawl, user):
    seed(user, '1131', 20)
    call_command('updatesem', crawl(ids=[]))
    assert SimCollect.objects.count() == 0
    seed(user, '1131', 25)
    call_command('updatesem', crawl(ids=[]), '-f')
    assert SimCollect.objects.count() == 0


def test_missing_file_raises(tmp_path):
    with pytest.raises(FileNotFoundError):
        call_command('updatesem', str(tmp_path / 'nope.json'))


def test_updates_latest_row_when_duplicates_exist(crawl):
    SemesterCoursesMapping.objects.create(semester='1131', file='old1.json')
    SemesterCoursesMapping.objects.create(semester='1131', file='old2.json')
    call_command('updatesem', crawl(file='new.json'))
    assert SemesterCoursesMapping.objects.count() == 2
    assert SemesterCoursesMapping.objects.order_by('-id').first().file == 'new.json'
    assert SemesterCoursesMapping.objects.order_by('id').first().file == 'old1.json'
