"""User-defined custom courses: /api/simulation/custom/."""
import json

import pytest
from django.core.management import call_command

from simulation.models import SimCollect, SimCustomCourse
from tests.conftest import post_json

pytestmark = pytest.mark.django_db

C = '/api/simulation/custom/'
GOOD = {'name': '清大 演算法', 'teacher': 'T', 'time': '3EF,4GH', 'room': '資電館', 'credit': 3, 'color': '#ff7675'}


def make(user, sem='1131', **kw):
    return SimCustomCourse.objects.create(user=user, semester=sem, **{'name': 'x', **kw})


def test_create_defaults_and_response_shape(client_a, user, settings):
    r = post_json(client_a, C + '?sem=1131', {'name': ' foo '})
    assert r.status_code == 201
    body = r.json()
    assert body == {'id': body['id'], 'name': 'foo', 'teacher': '', 'time': '', 'room': '',
                    'credit': 0.0, 'color': '#aebed1', 'visible': True}
    c = SimCustomCourse.objects.get(user=user)
    assert (c.semester, c.id) == ('1131', body['id'])


def test_list_filters_by_user_and_semester(client_a, client_b, user, other_user):
    make(user, '1131', name='mine')
    make(user, '1122', name='old')
    make(other_user, '1131', name='theirs')
    got = client_a.get(C + '?sem=1131').json()['courses']
    assert [c['name'] for c in got] == ['mine']
    assert client_a.get(C + '?sem=9999').json() == {'courses': []}


INVALID = [
    {}, {'name': ''}, {'name': '   '}, {'name': 'x' * 61},
    {'name': 'x', 'teacher': 'x' * 61}, {'name': 'x', 'room': 'x' * 61},
    {'name': 'x', 'room': 'a-b'}, {'name': 'x', 'room': 'a,b'},
    {'name': 'x', 'time': 'x' * 61}, {'name': 'x', 'time': '8A'}, {'name': 'x', 'time': '3'},
    {'name': 'x', 'time': 'EF'}, {'name': 'x', 'time': '3EF,'}, {'name': 'x', 'time': '3ef'},
    {'name': 'x', 'credit': -1}, {'name': 'x', 'credit': 100}, {'name': 'x', 'credit': 'abc'},
    {'name': 'x', 'color': 'red'}, {'name': 'x', 'color': '#12345'}, {'name': 'x', 'color': '#1234567'},
    {'name': 'x', 'visible': 'maybe'}, {'name': ['x']},
]


@pytest.mark.parametrize('url,payload', [
    *[(C, p) for p in INVALID],
    # json.loads accepts the non-standard NaN / Infinity literals
    (C, '{"name": "x", "credit": NaN}'), (C, '{"name": "x", "credit": Infinity}'),
    # semester longer than the column
    (C + '?sem=113111', GOOD),
])
def test_create_invalid_400(client_a, url, payload):
    assert post_json(client_a, url, payload).status_code == 400
    assert SimCustomCourse.objects.count() == 0


def test_patch_updates_only_given_fields(client_a, user):
    c = make(user, name='old', teacher='T', time='1A', color='#ff7675')
    r = post_json(client_a, f'{C}{c.pk}/', {'visible': False}, method='patch')
    assert r.status_code == 200
    assert r.json()['visible'] is False
    c.refresh_from_db()
    assert (c.name, c.teacher, c.time, c.color, c.visible) == ('old', 'T', '1A', '#ff7675', False)
    r = post_json(client_a, f'{C}{c.pk}/', {'name': 'new', 'time': ''}, method='patch')
    assert r.status_code == 200
    c.refresh_from_db()
    assert (c.name, c.time) == ('new', '')


@pytest.mark.parametrize('payload', [{'name': ''}, {'name': ' '}, {'time': 'zz'}, {'credit': 'nan'},
                                     {'color': 'blue'}, {'visible': 'maybe'}])
def test_patch_invalid_400_and_unchanged(client_a, user, payload):
    c = make(user, name='old')
    assert post_json(client_a, f'{C}{c.pk}/', payload, method='patch').status_code == 400
    c.refresh_from_db()
    assert c.name == 'old'


def test_delete(client_a, user):
    c = make(user)
    assert post_json(client_a, f'{C}{c.pk}/', {}, method='delete').status_code == 200
    assert not SimCustomCourse.objects.exists()
    assert post_json(client_a, f'{C}{c.pk}/', {}, method='delete').status_code == 404


def test_other_users_course_is_404_for_patch_and_delete(client_a, client_b, other_user):
    c = make(other_user, name='theirs')
    assert post_json(client_a, f'{C}{c.pk}/', {'name': 'hacked'}, method='patch').status_code == 404
    assert post_json(client_a, f'{C}{c.pk}/', {}, method='delete').status_code == 404
    assert client_a.get(C + '?sem=1131').json() == {'courses': []}
    c.refresh_from_db()
    assert c.name == 'theirs'


@pytest.mark.parametrize('method', ['get', 'post', 'patch', 'delete'])
def test_anonymous_redirected_to_login(anon, user, method):
    c = make(user)
    url = C if method in ('get', 'post') else f'{C}{c.pk}/'
    r = anon.get(url) if method == 'get' else post_json(anon, url, {'name': 'x'}, method=method)
    assert r.status_code == 302
    assert r['Location'].startswith('/accounts/login/?next=')
    assert SimCustomCourse.objects.count() == 1


def test_mutations_require_csrf_token(csrf_client_a, user):
    c = make(user)
    assert post_json(csrf_client_a, C, GOOD).status_code == 403
    assert post_json(csrf_client_a, f'{C}{c.pk}/', {'name': 'y'}, method='patch').status_code == 403
    assert post_json(csrf_client_a, f'{C}{c.pk}/', {}, method='delete').status_code == 403
    c.refresh_from_db()
    assert c.name == 'x'
    assert SimCustomCourse.objects.count() == 1
    assert csrf_client_a.get(C).status_code == 200  # reads need no token


def test_clear_removes_custom_courses_of_that_semester_only(client_a, client_b, user, other_user):
    make(user, '1131')
    make(user, '1122')
    make(other_user, '1131')
    SimCollect.objects.create(user=user, course_id='1131_1', semester='1131')
    assert client_a.post('/api/simulation/user/clear/?sem=1131').status_code == 200
    assert list(SimCustomCourse.objects.values_list('user__username', 'semester').order_by('user__username')) == [
        ('alice', '1122'), ('bob', '1131')]
    assert SimCollect.objects.count() == 0


def test_updatesem_does_not_touch_custom_courses(tmp_path, user):
    SimCollect.objects.create(user=user, course_id='1131_gone', semester='1131')
    make(user, '1131', name='keep')
    p = tmp_path / 'in.json'
    p.write_text(json.dumps({'semester': '1131', 'semesterDataFile': 'f.json', 'courseIds': []}))
    call_command('updatesem', str(p))
    assert not SimCollect.objects.exists()
    assert SimCustomCourse.objects.get().name == 'keep'


def test_custom_ids_cannot_collide_with_collected_course_ids(client_a, user):
    # the frontend ids custom courses "custom_<pk>"; a real SimCollect id must start with a
    # semester prefix of at most 5 characters, so "custom_<pk>" can never be collected.
    r = post_json(client_a, '/api/simulation/user/', {'course_id': f'custom_{make(user).pk}', 'visible': True})
    assert r.status_code == 400
    assert not SimCollect.objects.exists()
