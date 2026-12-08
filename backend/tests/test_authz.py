"""Authorization / isolation and anonymous access."""
import json

import pytest

from accounts.models import CoursesHistory, TrialSimulationData
from simulation.models import SimCollect, UserTimeTableExportTheme
from tests.conftest import post_json

LOGIN_REQUIRED = [
    ('get', '/api/accounts/courses_history/'),
    ('post', '/api/accounts/courses_history/'),
    ('get', '/api/accounts/sim_data'),
    ('post', '/api/accounts/sim_data'),
    ('post', '/api/accounts/sim_confirm'),
    ('get', '/api/accounts/sim_imported'),
    ('post', '/api/accounts/sim_imported'),
    ('post', '/api/accounts/sim_update'),
    ('post', '/api/accounts/setnickname/'),
    ('get', '/api/simulation/user/'),
    ('post', '/api/simulation/user/'),
    ('delete', '/api/simulation/user/'),
    ('get', '/api/simulation/user/clear/'),
    ('post', '/api/simulation/export/collect_theme/'),
]


@pytest.mark.django_db
@pytest.mark.parametrize('method,url', LOGIN_REQUIRED)
def test_anonymous_gets_redirect_to_login(anon, method, url):
    # NOTE: JSON API endpoints answer anonymous users with a 302 redirect to the
    # (non-existent) settings.LOGIN_URL '/accounts/login/' rather than 401/403.
    r = post_json(anon, url, {}, method=method) if method != 'get' else anon.get(url)
    assert r.status_code == 302
    assert r['Location'].startswith('/accounts/login/?next=')


@pytest.mark.django_db
@pytest.mark.parametrize('url', ['/api/simulation/all/', '/api/simulation/semesters/',
                                 '/api/bulletins/', '/api/csrf_token/', '/api/accounts/me/'])
def test_public_endpoints_accessible_anonymously(anon, url):
    assert anon.get(url).status_code in (200, 404)  # all/ is 404 without mapping


@pytest.mark.django_db
def test_simcollect_isolation(client_a, client_b, user, other_user):
    post_json(client_a, '/api/simulation/user/', {'course_id': '1131_1234', 'visible': True})
    # B cannot see it
    r = client_b.get('/api/simulation/user/?sem=1131')
    assert r.json() == {'courses': []}
    # B deleting same course_id does not remove A's row
    r = post_json(client_b, '/api/simulation/user/', {'course_id': '1131_1234'}, method='delete')
    assert r.status_code == 200
    assert SimCollect.objects.filter(user=user, course_id='1131_1234').exists()
    # B clearing does not touch A's
    client_b.get('/api/simulation/user/clear/?sem=1131')
    assert SimCollect.objects.filter(user=user).count() == 1
    # B posting same course creates a separate row
    post_json(client_b, '/api/simulation/user/', {'course_id': '1131_1234', 'visible': False})
    assert SimCollect.objects.get(user=user, course_id='1131_1234').visible is True
    assert SimCollect.objects.get(user=other_user, course_id='1131_1234').visible is False


@pytest.mark.django_db
def test_courses_history_isolation(client_a, client_b, user, other_user):
    post_json(client_a, '/api/accounts/courses_history/', {'data': 'secret-a'})
    r = client_b.get('/api/accounts/courses_history/')
    assert r.json()['data'] == '[]'
    post_json(client_b, '/api/accounts/courses_history/', {'data': 'b-data'})
    assert CoursesHistory.objects.get(user=user).data == 'secret-a'
    assert CoursesHistory.objects.get(user=other_user).data == 'b-data'


@pytest.mark.django_db
def test_trial_sim_isolation(client_a, client_b, user, other_user):
    client_a.post('/api/accounts/sim_confirm')
    post_json(client_a, '/api/accounts/sim_update', {'data': 'A-data', 'imported_courses': 'A-imp'})
    # B has no record
    assert client_b.get('/api/accounts/sim_data').json()['success'] is False
    assert client_b.get('/api/accounts/sim_imported').json()['success'] is False
    # B update without record -> 404, does not touch A
    r = post_json(client_b, '/api/accounts/sim_update', {'data': 'evil'})
    assert r.status_code == 404
    assert TrialSimulationData.objects.get(user=user).data == 'A-data'


@pytest.mark.django_db
def test_export_theme_belongs_to_poster(client_a, user):
    post_json(client_a, '/api/simulation/export/collect_theme/', {'theme': 'x'})
    assert UserTimeTableExportTheme.objects.get().user == user
