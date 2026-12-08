"""CSRF behavior with CsrfViewMiddleware enforced (dev settings strip it)."""
import pytest

from tests.conftest import post_json


def test_dev_settings_have_no_csrf_middleware(settings):
    # NOTE: development/test settings remove CsrfViewMiddleware entirely; only
    # production keeps it, so CSRF is never exercised by default dev runs.
    assert 'django.middleware.csrf.CsrfViewMiddleware' not in settings.MIDDLEWARE


def test_csrf_header_name(settings):
    assert settings.CSRF_HEADER_NAME == 'HTTP_X_XSRF_TOKEN'


@pytest.mark.django_db
def test_csrf_token_endpoint_sets_cookie(csrf_enforced):
    r = csrf_enforced.get('/api/csrf_token/')
    assert r.status_code == 200
    assert r.content == b''
    assert 'csrftoken' in r.cookies
    assert r.cookies['csrftoken'].value


@pytest.mark.django_db
def test_csrf_token_endpoint_works_in_dev_settings(anon):
    r = anon.get('/api/csrf_token/')
    assert r.status_code == 200
    assert 'csrftoken' in r.cookies  # ensure_csrf_cookie works regardless of middleware


@pytest.mark.django_db
def test_post_without_token_is_403(csrf_enforced, user):
    csrf_enforced.force_login(user)
    r = post_json(csrf_enforced, '/api/simulation/user/', {'course_id': '1131_1', 'visible': True})
    assert r.status_code == 403


@pytest.mark.django_db
def test_delete_and_get_clear_without_token(csrf_enforced, user):
    csrf_enforced.force_login(user)
    assert post_json(csrf_enforced, '/api/simulation/user/', {'course_id': 'x'}, method='delete').status_code == 403
    # NOTE: state-changing GET (/user/clear/) is not CSRF-protected (GET is a safe method).
    assert csrf_enforced.get('/api/simulation/user/clear/').status_code == 200


@pytest.mark.django_db
def test_post_with_cookie_and_header_succeeds(csrf_enforced, user):
    csrf_enforced.force_login(user)
    token = csrf_enforced.get('/api/csrf_token/').cookies['csrftoken'].value
    r = post_json(csrf_enforced, '/api/simulation/user/', {'course_id': '1131_1', 'visible': True},
                  HTTP_X_XSRF_TOKEN=token)
    assert r.status_code == 201


@pytest.mark.django_db
def test_wrong_header_token_is_403(csrf_enforced, user):
    csrf_enforced.force_login(user)
    csrf_enforced.get('/api/csrf_token/')
    r = post_json(csrf_enforced, '/api/simulation/user/', {'course_id': '1131_1', 'visible': True},
                  HTTP_X_XSRF_TOKEN='a' * 64)
    assert r.status_code == 403


@pytest.mark.django_db
def test_standard_header_name_is_not_accepted(csrf_enforced, user):
    csrf_enforced.force_login(user)
    token = csrf_enforced.get('/api/csrf_token/').cookies['csrftoken'].value
    r = post_json(csrf_enforced, '/api/simulation/user/', {'course_id': '1131_1', 'visible': True},
                  HTTP_X_CSRFTOKEN=token)
    assert r.status_code == 403


@pytest.mark.django_db
def test_csrfmiddlewaretoken_in_json_body_is_copied_to_header(csrf_enforced, user):
    csrf_enforced.force_login(user)
    token = csrf_enforced.get('/api/csrf_token/').cookies['csrftoken'].value
    r = post_json(csrf_enforced, '/api/simulation/user/',
                  {'course_id': '1131_1', 'visible': True, 'csrfmiddlewaretoken': token})
    assert r.status_code == 201


@pytest.mark.django_db
def test_oauth_login_redirect_is_get_only(csrf_enforced):
    assert csrf_enforced.post('/api/accounts/login/').status_code == 403


def test_production_settings_keep_csrf_middleware():
    import os
    import subprocess
    import sys
    from pathlib import Path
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
