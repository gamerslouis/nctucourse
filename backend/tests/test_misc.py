"""Settings smoke tests, signals, auth helpers, dev-only login middleware."""
import os
import subprocess
import sys
from pathlib import Path

import pytest
from django.contrib.auth.models import User
from django.core.management import call_command
from django.test import Client, override_settings

from accounts.models import Profile

pytestmark = pytest.mark.django_db

ROOT = Path(__file__).resolve().parent.parent


def test_manage_check_passes():
    call_command('check')


def test_no_pending_migrations():
    # raises SystemExit(1) when changes are detected
    call_command('makemigrations', check=True, dry_run=True, verbosity=0)


def test_test_settings_are_safe(settings):
    assert int(settings.TEST_AUTH_USER_ID) == -1
    assert settings.SEMESTER == '1131'
    assert settings.COURSE_FILE_ROOT.startswith('http://course-files.test')
    assert settings.DEBUG is False  # pytest-django forces DEBUG False


def test_utils_middleware_present_in_dev_settings(settings):
    assert 'utils.middleware.TestAccountLoginMiddleware' in settings.MIDDLEWARE


def test_test_account_login_middleware_logs_in_configured_user(user):
    # NOTE: dev-only middleware; if enabled in production it would log every
    # visitor in as the configured user. It is not in production MIDDLEWARE.
    with override_settings(TEST_AUTH_USER_ID=user.pk):
        body = Client().get('/api/accounts/me/').json()
    assert body['username'] == 'alice'


def test_test_account_login_middleware_missing_user_raises():
    with override_settings(TEST_AUTH_USER_ID=99999):
        with pytest.raises(User.DoesNotExist):
            Client().get('/api/accounts/me/')


def test_signal_creates_profile_once():
    u = User.objects.create_user('carol')
    assert Profile.objects.filter(user=u).count() == 1
    u.save()
    assert Profile.objects.filter(user=u).count() == 1


def test_profile_cascade_delete(user):
    user.delete()
    assert Profile.objects.count() == 0


def test_csrf_exempt_session_authentication(rf):
    from utils.authentication import CsrfExemptSessionAuthentication
    assert CsrfExemptSessionAuthentication().enforce_csrf(rf.post('/')) is None


def test_drf_settings(settings):
    assert settings.REST_FRAMEWORK['DEFAULT_AUTHENTICATION_CLASSES'][0] == \
        'utils.authentication.CsrfExemptSessionAuthentication'


def test_production_settings_manage_check():
    env = {k: v for k, v in os.environ.items() if not k.startswith('DATABASE_')}
    env.update(DJANGO_SETTINGS_MODULE='nctucourse.settings.production',
               SECRET_KEY='x' * 60, ALLOWED_HOSTS='example.com',
               CSRF_TRUSTED_ORIGINS='https://example.com', HOST_NAME='example.com')
    # `check` without --database does not connect to the DB.
    r = subprocess.run([sys.executable, 'manage.py', 'check'], cwd=ROOT, env=env,
                       capture_output=True, text=True)
    assert r.returncode == 0, r.stderr


def test_production_drf_auth_is_session_only():
    # Fresh interpreter: development.py mutates base.REST_FRAMEWORK in place, so importing
    # production in the test process would see the dev override.
    env = {k: v for k, v in os.environ.items() if not k.startswith('DATABASE_')}
    env.update(DJANGO_SETTINGS_MODULE='nctucourse.settings.production', SECRET_KEY='x' * 60)
    code = ('from django.conf import settings; '
            'print(settings.REST_FRAMEWORK["DEFAULT_AUTHENTICATION_CLASSES"])')
    r = subprocess.run([sys.executable, '-c', code], cwd=ROOT, env=env,
                       capture_output=True, text=True)
    assert r.returncode == 0, r.stderr
    assert r.stdout.strip() == "('rest_framework.authentication.SessionAuthentication',)"
