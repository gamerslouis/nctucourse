"""Settings used ONLY by the Playwright e2e suite (see /e2e).

Why this exists: `development.py` hard-codes the SQLite path to backend/db.sqlite3,
but the e2e harness needs a throw-away database in a temp directory. It also adds a
tiny URL conf (`e2e_urls`) exposing a data-reset endpoint so each test starts clean.
Never use in production.
"""
import os

from .development import *  # noqa: F401,F403

if os.environ.get('E2E_DB_ENGINE', 'sqlite') == 'mysql':
    # Opt-in MySQL mode. Connection details come from the same DATABASE_* variables as production.
    # The harness (e2e/harness/mysql-reset.py) drops and recreates this database on every start,
    # so the name must start with `e2e_` (checked here and there).
    _name = os.environ['DATABASE_NAME']
    if not _name.startswith('e2e_'):
        raise RuntimeError(f"E2E_DB_ENGINE=mysql requires DATABASE_NAME to start with 'e2e_', got {_name!r}")
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.mysql',
            'NAME': _name,
            'USER': os.environ['DATABASE_USER'],
            'PASSWORD': os.environ.get('DATABASE_PASSWORD', ''),
            'HOST': os.environ.get('DATABASE_HOST', '127.0.0.1'),
            'PORT': os.environ.get('DATABASE_PORT', '3306'),
            'OPTIONS': {'charset': 'utf8mb4'},
        }
    }
else:
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.sqlite3',
            'NAME': os.environ['E2E_DB_PATH'],
            # tests and the anonymous backend instance share the file
            'OPTIONS': {'timeout': 20},
        }
    }

ROOT_URLCONF = 'nctucourse.settings.e2e_urls'

# development.py hard-codes the default ports; follow the ones the harness was started with.
_front = os.environ.get('E2E_BASE_URL')
_api = os.environ.get('E2E_API_URL')
if _front:
    _front = _front.rstrip('/')
    SOCIAL_AUTH_LOGIN_REDIRECT_URL = LOGIN_REDIRECT_URL = LOGOUT_REDIRECT_URL = _front + '/'
    LOGIN_FAIL_REDIRECT_URL = _front + '/?fail=1'
if _api:
    _api = _api.rstrip('/')
    NCTU_OAUTH_REDIRECT_URL = _api + '/api/accounts/login'
    NYCU_OAUTH_REDIRECT_URL = _api + '/api/accounts/login/nycu'
