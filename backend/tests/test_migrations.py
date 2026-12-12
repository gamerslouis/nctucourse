import pytest
from django.db import connection
from django.db.migrations.executor import MigrationExecutor
from django.db.utils import IntegrityError

pytestmark = pytest.mark.django_db(transaction=True)


def migrate(targets):
    executor = MigrationExecutor(connection)
    executor.migrate(targets)
    return executor.loader.project_state(targets).apps


@pytest.fixture
def migration_state():
    yield migrate
    # leave the database fully migrated for whatever runs next
    executor = MigrationExecutor(connection)
    executor.migrate(executor.loader.graph.leaf_nodes())


def test_semester_dedupe_keeps_newest_row(migration_state):
    old = migration_state([('simulation', '0003_usertimetableexporttheme')])
    Mapping = old.get_model('simulation', 'SemesterCoursesMapping')
    Mapping.objects.create(semester='1131', file='old1.json')
    Mapping.objects.create(semester='1122', file='only.json')
    Mapping.objects.create(semester='1131', file='old2.json')
    newest = Mapping.objects.create(semester='1131', file='new.json')

    new = migration_state([('simulation', '0004_semestercoursesmapping_semester_unique')])
    Mapping = new.get_model('simulation', 'SemesterCoursesMapping')
    assert dict(Mapping.objects.values_list('semester', 'file')) == {
        '1131': 'new.json', '1122': 'only.json'}
    assert Mapping.objects.get(semester='1131').id == newest.id
    with pytest.raises(IntegrityError):
        Mapping.objects.create(semester='1131', file='dup.json')
