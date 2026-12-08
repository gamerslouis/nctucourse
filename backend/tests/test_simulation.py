import json

import pytest

from simulation.models import SemesterCoursesMapping, SimCollect, UserTimeTableExportTheme
from tests.conftest import post_json

U = '/api/simulation/user/'


@pytest.mark.django_db
def test_post_creates_with_semester_from_prefix(client_a, user):
    r = post_json(client_a, U, {'course_id': '1102_5678', 'visible': False})
    assert r.status_code == 201
    c = SimCollect.objects.get(user=user)
    assert (c.course_id, c.semester, c.visible) == ('1102_5678', '1102', False)


@pytest.mark.django_db
def test_repeat_post_updates_only_visible(client_a, user):
    post_json(client_a, U, {'course_id': '1131_1', 'visible': True})
    r = post_json(client_a, U, {'course_id': '1131_1', 'visible': False})
    assert r.status_code == 201
    assert SimCollect.objects.filter(user=user).count() == 1
    assert SimCollect.objects.get(user=user).visible is False


@pytest.mark.django_db
@pytest.mark.parametrize('payload', [{}, {'course_id': '1131_1'}, {'visible': True},
                                     {'course_id': '', 'visible': True},
                                     {'course_id': '1131_1', 'visible': 'maybe'}])
def test_post_invalid_payload_400(client_a, payload):
    assert post_json(client_a, U, payload).status_code == 400
    assert SimCollect.objects.count() == 0


@pytest.mark.django_db
def test_post_non_json_content_type_crashes(client_a):
    # NOTE: request.JSON is None -> serializer(data=None) is invalid -> 400 here
    # (unlike delete/other views which crash with AttributeError).
    assert client_a.post(U, data={'course_id': 'a', 'visible': True}).status_code == 400


@pytest.mark.django_db
def test_post_course_id_without_underscore_uses_whole_id_as_semester(client_a, user):
    # NOTE: no format validation; "abc" -> semester "abc". A >5 char prefix or
    # course_id >20 chars is accepted by SQLite but would fail on MySQL strict mode.
    assert post_json(client_a, U, {'course_id': 'abc', 'visible': True}).status_code == 201
    assert SimCollect.objects.get(user=user).semester == 'abc'


@pytest.mark.django_db
def test_get_filters_by_sem_and_serializes(client_a):
    post_json(client_a, U, {'course_id': '1131_1', 'visible': True})
    post_json(client_a, U, {'course_id': '1131_2', 'visible': False})
    post_json(client_a, U, {'course_id': '1122_9', 'visible': True})
    got = client_a.get(U + '?sem=1131').json()['courses']
    assert sorted(got, key=lambda c: c['course_id']) == [
        {'course_id': '1131_1', 'visible': True}, {'course_id': '1131_2', 'visible': False}]
    assert client_a.get(U + '?sem=1122').json()['courses'] == [{'course_id': '1122_9', 'visible': True}]
    assert client_a.get(U + '?sem=0000').json() == {'courses': []}


@pytest.mark.django_db
def test_get_defaults_to_settings_semester(client_a, settings):
    settings.SEMESTER = '1122'
    post_json(client_a, U, {'course_id': '1131_1', 'visible': True})
    post_json(client_a, U, {'course_id': '1122_9', 'visible': True})
    assert [c['course_id'] for c in client_a.get(U).json()['courses']] == ['1122_9']


@pytest.mark.django_db
def test_get_400_when_semester_none(client_a, settings):
    settings.SEMESTER = None
    assert client_a.get(U).status_code == 400
    assert client_a.get(U + '?sem=1131').status_code == 200


@pytest.mark.django_db
def test_delete(client_a, user):
    post_json(client_a, U, {'course_id': '1131_1', 'visible': True})
    assert post_json(client_a, U, {'course_id': '1131_1'}, method='delete').status_code == 200
    assert SimCollect.objects.count() == 0


@pytest.mark.django_db
def test_delete_nonexistent_is_200(client_a):
    assert post_json(client_a, U, {'course_id': 'nope'}, method='delete').status_code == 200


@pytest.mark.django_db
def test_delete_missing_course_id_400(client_a):
    assert post_json(client_a, U, {}, method='delete').status_code == 400


@pytest.mark.django_db
def test_delete_without_json_body_crashes(client_a):
    # NOTE: request.JSON is None (no JSON content type) -> AttributeError / 500.
    with pytest.raises(AttributeError):
        client_a.delete(U)


@pytest.mark.django_db
def test_clear_only_given_semester(client_a, user):
    for cid in ['1131_1', '1131_2', '1122_1']:
        post_json(client_a, U, {'course_id': cid, 'visible': True})
    r = client_a.get(U + 'clear/?sem=1131')
    assert r.status_code == 200
    assert list(SimCollect.objects.filter(user=user).values_list('course_id', flat=True)) == ['1122_1']


@pytest.mark.django_db
def test_clear_defaults_to_settings_semester(client_a, user, settings):
    settings.SEMESTER = '1122'
    for cid in ['1131_1', '1122_1']:
        post_json(client_a, U, {'course_id': cid, 'visible': True})
    client_a.get(U + 'clear/')
    assert list(SimCollect.objects.values_list('course_id', flat=True)) == ['1131_1']


@pytest.mark.django_db
def test_clear_with_semester_none_is_noop_200(client_a, settings):
    # NOTE: unlike GET user/, clear/ does not 400 when SEMESTER is None; filter(semester=None) matches nothing.
    settings.SEMESTER = None
    post_json(client_a, U, {'course_id': '1131_1', 'visible': True})
    assert client_a.get(U + 'clear/').status_code == 200
    assert SimCollect.objects.count() == 1


@pytest.mark.django_db
def test_unique_constraint(user):
    from django.db import IntegrityError, transaction
    SimCollect.objects.create(user=user, course_id='a', semester='1')
    with pytest.raises(IntegrityError), transaction.atomic():
        SimCollect.objects.create(user=user, course_id='a', semester='1')


@pytest.mark.django_db
def test_all_404_without_mapping(anon):
    assert anon.get('/api/simulation/all/').status_code == 404
    assert anon.get('/api/simulation/all/?sem=1131').status_code == 404


@pytest.mark.django_db
def test_all_returns_url(anon, settings):
    SemesterCoursesMapping.objects.create(semester='1131', file='1131.json')
    SemesterCoursesMapping.objects.create(semester='1122', file='b/1122.json')
    assert anon.get('/api/simulation/all/').json() == {'sem': '1131', 'url': 'http://course-files.test/1131.json'}
    assert anon.get('/api/simulation/all/?sem=1122').json()['url'] == 'http://course-files.test/b/1122.json'
    settings.COURSE_FILE_ROOT = 'https://cdn/x/'
    assert anon.get('/api/simulation/all/').json()['url'] == 'https://cdn/x/1131.json'


@pytest.mark.django_db
def test_all_duplicate_mapping_raises(anon):
    # NOTE: no unique constraint on SemesterCoursesMapping.semester; duplicates make .get() raise (500).
    from django.core.exceptions import MultipleObjectsReturned
    SemesterCoursesMapping.objects.create(semester='1131', file='a')
    SemesterCoursesMapping.objects.create(semester='1131', file='b')
    with pytest.raises(MultipleObjectsReturned):
        anon.get('/api/simulation/all/')


@pytest.mark.django_db
def test_semesters_distinct(anon):
    assert anon.get('/api/simulation/semesters/').json() == []
    for s, f in [('1131', 'a'), ('1122', 'b'), ('1131', 'c')]:
        SemesterCoursesMapping.objects.create(semester=s, file=f)
    assert sorted(anon.get('/api/simulation/semesters/').json()) == ['1122', '1131']


T = '/api/simulation/export/collect_theme/'


@pytest.mark.django_db
def test_theme_short_strings_not_json_validated(client_a):
    assert post_json(client_a, T, {'theme': 'x' * 30}).status_code == 201


@pytest.mark.django_db
def test_theme_31_chars_must_be_json(client_a):
    assert post_json(client_a, T, {'theme': 'x' * 31}).status_code == 400
    ok = json.dumps({'k': 'v' * 25})
    assert len(ok) > 30
    assert post_json(client_a, T, {'theme': ok}).status_code == 201


@pytest.mark.django_db
def test_theme_500_501_boundary(client_a):
    def js(n):
        base = json.dumps({'k': ''})
        return json.dumps({'k': 'v' * (n - len(base))})
    assert len(js(500)) == 500 and len(js(501)) == 501
    assert post_json(client_a, T, {'theme': js(500)}).status_code == 201
    assert post_json(client_a, T, {'theme': js(501)}).status_code == 400
    assert UserTimeTableExportTheme.objects.count() == 1


@pytest.mark.django_db
def test_theme_missing_or_wrong_type_400(client_a):
    assert post_json(client_a, T, {}).status_code == 400
    assert post_json(client_a, T, {'theme': None}).status_code == 400
    assert post_json(client_a, T, {'theme': 5}).status_code == 400
    assert UserTimeTableExportTheme.objects.count() == 0


@pytest.mark.django_db
def test_theme_list_value_stored(client_a):
    # NOTE: a short JSON list has len<=30, passes as-is, and is stored stringified (no type check).
    assert post_json(client_a, T, {'theme': [1]}).status_code == 201
    assert UserTimeTableExportTheme.objects.get().theme == '[1]'
