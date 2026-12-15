import json

import pytest
from django.contrib.auth.models import User
from django.test import Client


@pytest.fixture
def user(db):
    return User.objects.create_user('alice', 'alice@example.com', 'pw')


@pytest.fixture
def other_user(db):
    return User.objects.create_user('bob', 'bob@example.com', 'pw')


@pytest.fixture
def client_a(user):
    c = Client()
    c.force_login(user)
    return c


@pytest.fixture
def client_b(other_user):
    c = Client()
    c.force_login(other_user)
    return c


@pytest.fixture
def anon():
    return Client()


@pytest.fixture
def csrf_enforced(settings):
    """Re-enable CsrfViewMiddleware (development settings strip it)."""
    mw = [m for m in settings.MIDDLEWARE if m != 'django.middleware.csrf.CsrfViewMiddleware']
    idx = mw.index('django.contrib.sessions.middleware.SessionMiddleware') + 2
    mw.insert(idx, 'django.middleware.csrf.CsrfViewMiddleware')
    settings.MIDDLEWARE = mw
    return Client(enforce_csrf_checks=True)


@pytest.fixture
def csrf_client_a(csrf_enforced, user):
    csrf_enforced.force_login(user)
    return csrf_enforced


def post_json(client, url, payload, method='post', **extra):
    body = payload if isinstance(payload, (str, bytes)) else json.dumps(payload)
    return getattr(client, method)(url, data=body, content_type='application/json', **extra)


def seed_collects(user, sem, n):
    from simulation.models import SimCollect
    for i in range(n):
        SimCollect.objects.create(user=user, course_id=f'{sem}_{i}', semester=sem)
