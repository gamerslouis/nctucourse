import pytest
from django.contrib.auth.hashers import check_password, is_password_usable, make_password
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


def test_non_staff_passwords_become_unusable_staff_untouched(migration_state):
    # By design every non-staff, non-superuser password goes unusable (they have no way to use
    # one), including a "real" one; staff and superusers keep theirs.

    old = migration_state([('accounts', '0003_profile')])
    User = old.get_model('auth', 'User')
    User.objects.create(username='empty', password=make_password(''))
    User.objects.create(username='blank', password='')
    User.objects.create(username='real', password=make_password('s3cret'))
    User.objects.create(username='staff', password=make_password(''), is_staff=True)
    User.objects.create(username='root', password=make_password('r'), is_superuser=True)
    User.objects.create(username='oauth', password=make_password(None))
    before = {u.username: u.password for u in User.objects.all()}

    new = migration_state([('accounts', '0004_unusable_nonstaff_passwords')])
    users = {u.username: u for u in new.get_model('auth', 'User').objects.all()}
    for name in ('empty', 'blank', 'real'):
        assert not is_password_usable(users[name].password)
    for name in ('staff', 'root', 'oauth'):
        assert users[name].password == before[name]
    assert check_password('', users['staff'].password)
    assert check_password('r', users['root'].password)


def test_custom_course_table_is_added_on_top_of_semester_unique(migration_state):
    old = migration_state([('simulation', '0004_semestercoursesmapping_semester_unique')])
    with pytest.raises(LookupError):
        old.get_model('simulation', 'SimCustomCourse')
    new = migration_state([('simulation', '0005_simcustomcourse')])
    Custom = new.get_model('simulation', 'SimCustomCourse')
    user = new.get_model('auth', 'User').objects.create(username='u')
    c = Custom.objects.create(user=user, semester='1131', name='x')
    assert (c.visible, c.credit, c.color, c.time) == (True, 0, '#aebed1', '')
