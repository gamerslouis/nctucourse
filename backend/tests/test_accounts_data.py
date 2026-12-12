"""courses_history, trial sim, nickname."""
import json

import pytest

from accounts.models import CoursesHistory, Profile, TrialSimulationData
from tests.conftest import post_json

pytestmark = pytest.mark.django_db

H = '/api/accounts/courses_history/'


def test_history_get_creates_default(client_a, user):
    r = client_a.get(H)
    body = r.json()
    assert body['data'] == '[]'
    assert body['last_updated_time']
    assert CoursesHistory.objects.filter(user=user).count() == 1


def test_history_round_trip(client_a):
    payload = json.dumps([{'id': '1131_1', 'name': '微積分'}])
    assert post_json(client_a, H, {'data': payload}).status_code == 200
    assert client_a.get(H).json()['data'] == payload


def test_history_post_twice_keeps_one_row(client_a, user):
    post_json(client_a, H, {'data': 'a'})
    post_json(client_a, H, {'data': 'b'})
    assert CoursesHistory.objects.filter(user=user).count() == 1
    assert client_a.get(H).json()['data'] == 'b'


def test_history_size_boundary(client_a):
    assert post_json(client_a, H, {'data': 'x' * 20000}).status_code == 200
    assert post_json(client_a, H, {'data': 'x' * 20001}).status_code == 413
    assert client_a.get(H).json()['data'] == 'x' * 20000


def test_history_missing_data_is_400(client_a):
    assert post_json(client_a, H, {}).status_code == 400
    assert post_json(client_a, H, {'data': None}).status_code == 400


def test_history_non_json_body_is_400(client_a):
    r = client_a.post(H, data={'data': 'x'})
    assert r.status_code == 400
    assert 'application/json' in r.json()['error']


def test_history_unicode_and_non_string_data(client_a):
    post_json(client_a, H, {'data': '日本語 ✓'})
    assert client_a.get(H).json()['data'] == '日本語 ✓'
    # NOTE: no type check on data; a list passes len() and is stored stringified.
    assert post_json(client_a, H, {'data': [1, 2]}).status_code == 200
    assert client_a.get(H).json()['data'] == '[1, 2]'


S = '/api/accounts/'


def test_trial_sim_flow(client_a, user):
    assert client_a.get(S + 'sim_data').json() == {'success': False, 'data': '', 'last_updated_time': ''}
    assert client_a.get(S + 'sim_imported').json() == {'success': False, 'imported': ''}
    assert post_json(client_a, S + 'sim_update', {'data': 'x'}).status_code == 404

    assert client_a.post(S + 'sim_confirm').status_code == 204
    assert client_a.post(S + 'sim_confirm').status_code == 204  # idempotent
    assert TrialSimulationData.objects.filter(user=user).count() == 1

    assert client_a.get(S + 'sim_data').json() == {'success': True, 'data': '', 'last_updated_time': ''}
    assert client_a.get(S + 'sim_imported').json() == {'success': True, 'imported_courses': ''}
    # POST variants behave like GET
    assert client_a.post(S + 'sim_data').json()['success'] is True
    assert client_a.post(S + 'sim_imported').json()['success'] is True


def test_trial_sim_update_round_trip(client_a, user):
    client_a.post(S + 'sim_confirm')
    payload = {'data': 'D' * 5000, 'imported_courses': json.dumps(['a'] * 100),
               'last_updated_time': '2024-01-02T03:04:05Z'}
    assert post_json(client_a, S + 'sim_update', payload).status_code == 204
    d = client_a.get(S + 'sim_data').json()
    assert d['data'] == 'D' * 5000
    assert d['last_updated_time']
    assert client_a.get(S + 'sim_imported').json()['imported_courses'] == payload['imported_courses']


def test_trial_sim_large_payload(client_a):
    client_a.post(S + 'sim_confirm')
    # (~2 MB body; Django's DATA_UPLOAD_MAX_MEMORY_SIZE default is 2.5 MB)
    big = 'x' * 1_000_000
    assert post_json(client_a, S + 'sim_update', {'data': big, 'imported_courses': big}).status_code == 204
    assert client_a.get(S + 'sim_data').json()['data'] == big
    assert client_a.get(S + 'sim_imported').json()['imported_courses'] == big


def test_trial_sim_update_is_full_replace_not_partial(client_a):
    client_a.post(S + 'sim_confirm')
    post_json(client_a, S + 'sim_update', {'data': 'one', 'imported_courses': 'imp'})
    # Not partial: serializer instance update without partial=True; fields with
    # model defaults are optional, so omitted fields stay unchanged.
    assert post_json(client_a, S + 'sim_update', {'data': 'two'}).status_code == 204
    assert client_a.get(S + 'sim_data').json()['data'] == 'two'
    assert client_a.get(S + 'sim_imported').json()['imported_courses'] == 'imp'


def test_trial_sim_update_invalid(client_a):
    client_a.post(S + 'sim_confirm')
    assert post_json(client_a, S + 'sim_update', {'last_updated_time': 'not-a-date'}).status_code == 400


NICK = '/api/accounts/setnickname/'


def test_setnickname(client_a, user):
    assert post_json(client_a, NICK, {'nickname': 'Ali'}).status_code == 200
    assert Profile.objects.get(user=user).nickname == 'Ali'
    assert client_a.get('/api/accounts/me/').json()['nickname'] == 'Ali'


def test_setnickname_missing_is_noop_200(client_a, user):
    post_json(client_a, NICK, {'nickname': 'Ali'})
    assert post_json(client_a, NICK, {}).status_code == 200
    assert Profile.objects.get(user=user).nickname == 'Ali'


def test_setnickname_length_limit(client_a, user):
    # max_length=50 is only enforced by MySQL/MariaDB (DataError -> 500); the view must
    # reject too long values with 400 on every database.
    assert post_json(client_a, NICK, {'nickname': 'n' * 50}).status_code == 200
    assert Profile.objects.get(user=user).nickname == 'n' * 50
    assert post_json(client_a, NICK, {'nickname': 'n' * 51}).status_code == 400
    assert post_json(client_a, NICK, {'nickname': '暱' * 51}).status_code == 400
    assert post_json(client_a, NICK, {'nickname': '暱' * 50}).status_code == 200
    assert Profile.objects.get(user=user).nickname == '暱' * 50


def test_setnickname_no_content_validation(client_a, user):
    # NOTE: no content validation; empty string and arbitrary markup are accepted.
    assert post_json(client_a, NICK, {'nickname': ''}).status_code == 200
    assert post_json(client_a, NICK, {'nickname': '<script>alert(1)</script>'}).status_code == 200
    assert Profile.objects.get(user=user).nickname == '<script>alert(1)</script>'


def test_setnickname_only_post(client_a):
    assert client_a.get(NICK).status_code == 405


def test_body_over_django_upload_limit_is_400(client_a):
    client_a.post(S + 'sim_confirm')
    big = 'x' * 1_500_000
    # Bodies > 2.5 MB (DATA_UPLOAD_MAX_MEMORY_SIZE) fail in the JSON middleware's
    # request.body access; Django turns RequestDataTooBig into a 400.
    r = post_json(client_a, S + 'sim_update', {'data': big, 'imported_courses': big})
    assert r.status_code == 400


@pytest.mark.parametrize('method,url', [
    ('post', '/api/accounts/setnickname/'),
    ('post', '/api/accounts/courses_history/'),
    ('post', '/api/accounts/sim_update'),
    ('post', '/api/simulation/user/'),
    ('delete', '/api/simulation/user/'),
    ('post', '/api/simulation/export/collect_theme/'),
])
def test_non_json_content_type_is_400_not_500(client_a, method, url):
    client_a.post('/api/accounts/sim_confirm')
    for kwargs in ({}, {'data': {'a': 'b'}}, {'data': 'x=1', 'content_type': 'text/plain'}):
        r = getattr(client_a, method)(url, **kwargs)
        assert r.status_code == 400, (url, kwargs)
        assert 'application/json' in r.json()['error']


def test_non_json_content_type_anonymous_still_redirects_to_login(anon):
    assert anon.post('/api/accounts/setnickname/', data={'nickname': 'x'}).status_code == 302
