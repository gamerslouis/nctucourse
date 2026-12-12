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


def test_empty_passwords_become_unusable(migration_state):
    from django.contrib.auth.hashers import check_password, is_password_usable, make_password

    old = migration_state([('accounts', '0003_profile')])
    User = old.get_model('auth', 'User')
    empty = User.objects.create(username='empty', password=make_password(''))
    real = User.objects.create(username='real', password=make_password('s3cret'))
    staff = User.objects.create(username='staff', password=make_password(''), is_staff=True)
    root = User.objects.create(username='root', password=make_password(''), is_superuser=True)
    unusable = User.objects.create(username='oauth', password=make_password(None))
    blank = User.objects.create(username='blank', password='')
    before = {u.username: u.password for u in User.objects.all()}

    new = migration_state([('accounts', '0004_unusable_empty_passwords')])
    users = {u.username: u for u in new.get_model('auth', 'User').objects.all()}
    assert not is_password_usable(users['empty'].password)
    assert users['real'].password == before['real'] and check_password('s3cret', users['real'].password)
    for name in ('staff', 'root', 'oauth', 'blank'):
        assert users[name].password == before[name]
    assert is_password_usable(users['staff'].password)
