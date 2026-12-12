"""OAuth login flow, logout, /me/. All outbound HTTP is mocked."""
from unittest import mock

import pytest
from django.contrib.auth.models import User
from social_django.models import UserSocialAuth

from accounts import nctu_auth
from accounts.models import Profile

pytestmark = pytest.mark.django_db


def test_login_redirect_nctu(anon, settings):
    r = anon.get('/api/accounts/login/')
    assert r.status_code == 302
    assert r['Location'] == ('https://id.nctu.edu.tw/o/authorize/?client_id=nctu-client-id'
                             '&response_type=code&scope=profile')


def test_login_redirect_nycu(anon):
    r = anon.get('/api/accounts/login/nycu/')
    assert r.status_code == 302
    assert r['Location'] == ('https://id.nycu.edu.tw/o/authorize/?client_id=nycu-client-id'
                             '&response_type=code&scope=profile')


def test_login_when_authenticated_redirects_home(client_a, settings):
    r = client_a.get('/api/accounts/login/nycu/')
    assert r.status_code == 302
    assert r['Location'] == settings.LOGIN_REDIRECT_URL


def test_redirect_urls_in_settings(settings):
    assert settings.NCTU_OAUTH_REDIRECT_URL == 'http://127.0.0.1:8000/api/accounts/login'
    assert settings.NYCU_OAUTH_REDIRECT_URL == 'http://127.0.0.1:8000/api/accounts/login/nycu'


def _patch_oauth(profile, token='tok'):
    return (mock.patch('accounts.views.nctu_auth.auth_step1', return_value=token),
            mock.patch('accounts.views.nctu_auth.auth_step2', return_value=profile))


def test_oauth_login_creates_new_user(anon, settings):
    p1, p2 = _patch_oauth({'username': 'newuser', 'email': 'new@nycu.edu.tw'})
    with p1 as s1, p2 as s2:
        r = anon.get('/api/accounts/login/nycu/?code=abc')
    s1.assert_called_once_with('abc', 'nycu')
    s2.assert_called_once_with('tok', 'nycu')
    assert r.status_code == 302
    assert r['Location'] == settings.LOGIN_REDIRECT_URL
    u = User.objects.get(username='newuser')
    assert u.email == 'new@nycu.edu.tw'
    # OAuth-created users must not have a usable password (empty-password login must fail).
    assert not u.has_usable_password()
    assert not u.check_password('')
    assert Profile.objects.get(user=u).nickname == ''
    assert anon.session['_auth_user_id'] == str(u.pk)
    assert anon.get('/api/accounts/me/').json()['username'] == 'newuser'


def test_oauth_login_reuses_existing_user_and_updates_email(anon, user):
    p1, p2 = _patch_oauth({'username': 'alice', 'email': 'changed@nycu.edu.tw'})
    with p1, p2:
        anon.get('/api/accounts/login/?code=abc')
    assert User.objects.count() == 1
    user.refresh_from_db()
    assert user.email == 'changed@nycu.edu.tw'
    assert anon.session['_auth_user_id'] == str(user.pk)


def test_oauth_login_user_with_social_auth_row(anon, user):
    UserSocialAuth.objects.create(user=user, provider='google-oauth2', uid='g-1')
    p1, p2 = _patch_oauth({'username': 'alice', 'email': 'a@x.com'})
    with p1, p2:
        anon.get('/api/accounts/login/?code=abc')
    assert User.objects.count() == 1
    assert UserSocialAuth.objects.filter(user=user).count() == 1
    body = anon.get('/api/accounts/me/').json()
    assert body['social'] == [{'id': UserSocialAuth.objects.get().id, 'uid': 'g-1'}]


def test_oauth_login_inactive_user_redirects_fail(anon, user, settings):
    user.is_active = False
    user.save()
    p1, p2 = _patch_oauth({'username': 'alice', 'email': 'a@x.com'})
    with p1, p2:
        r = anon.get('/api/accounts/login/?code=abc')
    assert r['Location'] == settings.LOGIN_FAIL_REDIRECT_URL
    assert '_auth_user_id' not in anon.session


def test_oauth_login_with_failed_upstream_redirects_to_fail_url(anon, settings):
    # retry() returns None after 3 failed tries; the view must treat that as a failed login.
    with mock.patch('accounts.nctu_auth.requests.post', side_effect=RuntimeError('boom')) as post:
        with mock.patch('accounts.nctu_auth.requests.get') as get:
            r = anon.get('/api/accounts/login/?code=bad')
    assert post.call_count == 3
    get.assert_not_called()
    assert r.status_code == 302
    assert r['Location'] == settings.LOGIN_FAIL_REDIRECT_URL
    assert '_auth_user_id' not in anon.session


def test_oauth_login_with_failed_profile_fetch_redirects_to_fail_url(anon, settings):
    with mock.patch('accounts.nctu_auth.auth_step1', return_value='tok'), \
            mock.patch('accounts.nctu_auth.requests.get', side_effect=RuntimeError('boom')) as get:
        r = anon.get('/api/accounts/login/?code=bad')
    assert get.call_count == 3
    assert r.status_code == 302
    assert r['Location'] == settings.LOGIN_FAIL_REDIRECT_URL
    assert User.objects.count() == 0


def test_auth_step1_posts_expected_payload(settings):
    resp = mock.Mock()
    resp.json.return_value = {'access_token': 'T'}
    with mock.patch('accounts.nctu_auth.requests.post', return_value=resp) as post:
        assert nctu_auth.auth_step1('CODE', 'nycu') == 'T'
    post.assert_called_once_with('https://id.nycu.edu.tw/o/token/', data={
        'grant_type': 'authorization_code', 'code': 'CODE',
        'client_id': 'nycu-client-id', 'client_secret': 'nycu-client-secret',
        'redirect_uri': 'http://127.0.0.1:8000/api/accounts/login/nycu'})


def test_auth_step2_requires_username():
    resp = mock.Mock()
    resp.json.return_value = {'username': 'u', 'email': 'e'}
    with mock.patch('accounts.nctu_auth.requests.get', return_value=resp) as get:
        assert nctu_auth.auth_step2('T', 'nctu') == {'username': 'u', 'email': 'e'}
    assert get.call_args.kwargs['headers'] == {'Authorization': 'Bearer T'}
    resp.json.return_value = {}
    with mock.patch('accounts.nctu_auth.requests.get', return_value=resp):
        assert nctu_auth.auth_step2('T', 'nctu') is None


def test_retry_decorator_retries_until_valid():
    calls = []

    @nctu_auth.retry(times=3, validator=lambda r: r == 2)
    def f():
        calls.append(1)
        return len(calls)
    assert f() == 2


def test_logout_redirects_and_clears_session(client_a, settings):
    r = client_a.get('/api/accounts/logout/')
    assert r.status_code == 302
    assert r['Location'] == settings.LOGOUT_REDIRECT_URL
    assert '_auth_user_id' not in client_a.session


def test_logout_anonymous_ok(anon):
    assert anon.get('/api/accounts/logout/').status_code == 302


def test_me_anonymous(anon):
    r = anon.get('/api/accounts/me/')
    assert r.json() == {'is_anonymous': True, 'username': '', 'email': ''}


def test_me_logged_in(client_a):
    body = client_a.get('/api/accounts/me/').json()
    assert body == {'is_anonymous': False, 'username': 'alice', 'email': 'alice@example.com',
                    'social': [], 'nickname': ''}


def test_social_django_urls_mounted():
    from django.urls import resolve
    assert resolve('/api/login/google-oauth2/').url_name == 'begin'
    assert resolve('/api/complete/google-oauth2/').url_name == 'complete'


def test_google_login_begin_redirects_to_google(anon):
    r = anon.post('/api/login/google-oauth2/')
    assert r.status_code == 302
    assert r['Location'].startswith('https://accounts.google.com/o/oauth2/auth')


def test_google_login_begin_rejects_get(anon):
    # NOTE: social-auth-app-django >= 6 makes the begin view POST-only, by design. The frontend
    # (Components/GoogleLoginButton.js) therefore submits a CSRF-protected POST form instead of
    # linking to it; a plain GET stays 405.
    assert anon.get('/api/login/google-oauth2/').status_code == 405


def test_google_login_begin_form_post_with_csrf_token(csrf_enforced):
    # What the frontend does: GET /api/csrf_token/ (sets the cookie), then a form-encoded POST
    # carrying the cookie value as csrfmiddlewaretoken.
    assert csrf_enforced.get('/api/csrf_token/').status_code == 200
    token = csrf_enforced.cookies['csrftoken'].value
    r = csrf_enforced.post('/api/login/google-oauth2/', {'csrfmiddlewaretoken': token})
    assert r.status_code == 302
    assert r['Location'].startswith('https://accounts.google.com/o/oauth2/auth')


def test_google_login_begin_form_post_without_csrf_token_is_forbidden(csrf_enforced):
    assert csrf_enforced.get('/api/csrf_token/').status_code == 200
    assert csrf_enforced.post('/api/login/google-oauth2/').status_code == 403


def test_oauth_login_works_for_user_with_unusable_password(anon, settings):
    u = User.objects.create_user('legacy', 'legacy@nycu.edu.tw', 'x')
    u.set_unusable_password()
    u.save()
    p1, p2 = _patch_oauth({'username': 'legacy', 'email': 'legacy@nycu.edu.tw'})
    with p1, p2:
        r = anon.get('/api/accounts/login/nycu/?code=abc')
    assert r['Location'] == settings.LOGIN_REDIRECT_URL
    assert anon.session['_auth_user_id'] == str(u.pk)
