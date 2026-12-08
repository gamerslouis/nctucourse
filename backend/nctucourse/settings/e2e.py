"""Settings used ONLY by the Playwright e2e suite (see /e2e).

Why this exists: `development.py` hard-codes the SQLite path to backend/db.sqlite3,
but the e2e harness needs a throw-away database in a temp directory. It also adds a
tiny URL conf (`e2e_urls`) exposing a data-reset endpoint so each test starts clean.
Never use in production.
"""
import os

from .development import *  # noqa: F401,F403

DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.sqlite3',
        'NAME': os.environ['E2E_DB_PATH'],
        # tests and the anonymous backend instance share the file
        'OPTIONS': {'timeout': 20},
    }
}

ROOT_URLCONF = 'nctucourse.settings.e2e_urls'
