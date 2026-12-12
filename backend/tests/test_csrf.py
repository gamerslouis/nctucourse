"""CSRF behavior with CsrfViewMiddleware enforced (dev settings strip it)."""
import os
import subprocess
import sys
from pathlib import Path

import pytest

from tests.conftest import post_json

pytestmark = pytest.mark.django_db


def test_dev_settings_have_no_csrf_middleware(settings):
    # NOTE: development/test settings remove CsrfViewMiddleware entirely; only
    # production keeps it, so CSRF is never exercised by default dev runs.
    assert 'django.middleware.csrf.CsrfViewMiddleware' not in settings.MIDDLEWARE


def test_csrf_header_name(settings):
    assert settings.CSRF_HEADER_NAME == 'HTTP_X_XSRF_TOKEN'


def test_csrf_token_endpoint_sets_cookie(csrf_enforced):
    r = csrf_enforced.get('/api/csrf_token/')
    assert r.status_code == 200
    assert r.content == b''
    assert 'csrftoken' in r.cookies
    assert r.cookies['csrftoken'].value


def test_csrf_token_endpoint_works_in_dev_settings(anon):
    r = anon.get('/api/csrf_token/')
    assert r.status_code == 200
    assert 'csrftoken' in r.cookies  # ensure_csrf_cookie works regardless of middleware


def test_post_without_token_is_403(csrf_client_a):
    r = post_json(csrf_client_a, '/api/simulation/user/', {'course_id': '1131_1', 'visible': True})
    assert r.status_code == 403


def test_delete_and_get_clear_without_token(csrf_client_a):
    assert post_json(csrf_client_a, '/api/simulation/user/', {'course_id': 'x'}, method='delete').status_code == 403
    # clear/ is POST-only and therefore CSRF-protected like the other mutating endpoints.
    assert csrf_client_a.post('/api/simulation/user/clear/').status_code == 403
    assert csrf_client_a.get('/api/simulation/user/clear/').status_code == 405


def test_clear_with_token_succeeds(csrf_client_a, user):
    from simulation.models import SimCollect
    SimCollect.objects.create(user=user, course_id='1131_1', semester='1131')
    token = csrf_client_a.get('/api/csrf_token/').cookies['csrftoken'].value
    r = csrf_client_a.post('/api/simulation/user/clear/?sem=1131', HTTP_X_XSRF_TOKEN=token)
    assert r.status_code == 200
    assert SimCollect.objects.count() == 0


def test_post_with_cookie_and_header_succeeds(csrf_client_a):
    token = csrf_client_a.get('/api/csrf_token/').cookies['csrftoken'].value
    r = post_json(csrf_client_a, '/api/simulation/user/', {'course_id': '1131_1', 'visible': True},
                  HTTP_X_XSRF_TOKEN=token)
    assert r.status_code == 201


def test_wrong_header_token_is_403(csrf_client_a):
    csrf_client_a.get('/api/csrf_token/')
    r = post_json(csrf_client_a, '/api/simulation/user/', {'course_id': '1131_1', 'visible': True},
                  HTTP_X_XSRF_TOKEN='a' * 64)
    assert r.status_code == 403


def test_standard_header_name_is_not_accepted(csrf_client_a):
    token = csrf_client_a.get('/api/csrf_token/').cookies['csrftoken'].value
    r = post_json(csrf_client_a, '/api/simulation/user/', {'course_id': '1131_1', 'visible': True},
                  HTTP_X_CSRFTOKEN=token)
    assert r.status_code == 403


def test_csrfmiddlewaretoken_in_json_body_is_copied_to_header(csrf_client_a):
    token = csrf_client_a.get('/api/csrf_token/').cookies['csrftoken'].value
    r = post_json(csrf_client_a, '/api/simulation/user/',
                  {'course_id': '1131_1', 'visible': True, 'csrfmiddlewaretoken': token})
    assert r.status_code == 201


def test_oauth_login_redirect_is_get_only(csrf_enforced):
    assert csrf_enforced.post('/api/accounts/login/').status_code == 403


def test_production_settings_keep_csrf_middleware():
    root = Path(__file__).resolve().parent.parent
    env = {**os.environ, 'DJANGO_SETTINGS_MODULE': 'nctucourse.settings.production',
           'ALLOWED_HOSTS': 'example.com', 'CSRF_TRUSTED_ORIGINS': 'https://example.com'}
    out = subprocess.run(
        [sys.executable, '-c',
         'import django;django.setup();from django.conf import settings as s;'
         'print(s.MIDDLEWARE);print(s.CSRF_TRUSTED_ORIGINS);print(s.DEBUG)'],
        cwd=root, env=env, capture_output=True, text=True, check=True).stdout
    assert 'django.middleware.csrf.CsrfViewMiddleware' in out
    assert "['https://example.com']" in out
    assert out.strip().endswith('False')
