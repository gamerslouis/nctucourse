"""Settings used by the pytest suite.

Must work with no .env file and no network access.

Database: SQLite in memory by default. Set ``TEST_DB_ENGINE=mysql`` to use MySQL;
connection details come from the same ``DATABASE_*`` env vars as production.
"""
import os

from .development import *

EMAIL_BACKEND = 'django.core.mail.backends.locmem.EmailBackend'
VERIFY_EMAIL_TEMPLATE = 'accounts/verify-email-test-template.html'

# Never auto-login a test account, regardless of the environment/.env.
TEST_AUTH_USER_ID = -1

SECRET_KEY = 'test-secret-key'
SEMESTER = '1131'
COURSE_FILE_ROOT = 'http://course-files.test/'
NCTU_OAUTH_CLIENT_ID = 'nctu-client-id'
NCTU_OAUTH_CLIENT_SECRET = 'nctu-client-secret'
NYCU_OAUTH_CLIENT_ID = 'nycu-client-id'
NYCU_OAUTH_CLIENT_SECRET = 'nycu-client-secret'
SOCIAL_AUTH_GOOGLE_OAUTH2_KEY = 'google-key'
SOCIAL_AUTH_GOOGLE_OAUTH2_SECRET = 'google-secret'

# Fast hashing for tests.
PASSWORD_HASHERS = ['django.contrib.auth.hashers.MD5PasswordHasher']

if os.environ.get('TEST_DB_ENGINE', 'sqlite') == 'mysql':
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.mysql',
            'NAME': os.environ.get('DATABASE_NAME', 'nctucourse'),
            'USER': os.environ.get('DATABASE_USER', 'root'),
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
            'NAME': ':memory:',
        }
    }
