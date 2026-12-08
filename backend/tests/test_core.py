import datetime
import json

import pytest
from django.utils import timezone

from core.models import Bulletin


def mk(**kw):
    kw.setdefault('category', 0)
    kw.setdefault('title', 't')
    return Bulletin.objects.create(**kw)


@pytest.mark.django_db
def test_empty_bulletins(anon):
    assert anon.get('/api/bulletins/').json() == {'bulletins': []}


@pytest.mark.django_db
def test_bulletin_shape_and_empty_content_omitted(anon):
    b = mk(title='Hello', content='', category=2, priority=5)
    got = anon.get('/api/bulletins/').json()['bulletins']
    assert got == [{'title': 'Hello', 'timestamp': timezone.localtime(b.last_updated_time).strftime('%y/%m/%d'),
                    'type': 2, 'priority': 5}]
    mk(title='C', content='body')
    assert 'content' in anon.get('/api/bulletins/').json()['bulletins'][1]


@pytest.mark.django_db
def test_bulletins_all_returned_in_pk_order_no_visibility_filter(anon):
    # NOTE: no ordering in the view/Meta and no visibility/priority filtering: every
    # bulletin is returned in DB (insertion) order; `priority` is only passed through.
    mk(title='low', priority=0)
    mk(title='high', priority=100)
    mk(title='mid', priority=50)
    got = anon.get('/api/bulletins/').json()['bulletins']
    assert [b['title'] for b in got] == ['low', 'high', 'mid']


@pytest.mark.django_db
def test_last_updated_time_only_changes_on_title_or_content():
    b = mk(title='a', content='c')
    t0 = b.last_updated_time
    old = t0 - datetime.timedelta(days=1)
    Bulletin.objects.filter(pk=b.pk).update(last_updated_time=old)
    b.refresh_from_db()
    b.priority = 9
    b.save()
    b.refresh_from_db()
    assert b.last_updated_time == old
    b.title = 'new'
    b.save()
    b.refresh_from_db()
    assert b.last_updated_time > old


# JsonRequestMiddleware ---------------------------------------------------------
# Exercised through setnickname (reads request.JSON) and a direct middleware call.

def _mw(rf, body=b'', content_type='application/json', **extra):
    from core.middleware import JsonRequestMiddleware
    if not body:
        extra['CONTENT_TYPE'] = content_type  # test client drops it for empty bodies
        req = rf.generic('POST', '/x', data=b'', **extra)
    else:
        req = rf.post('/x', data=body, content_type=content_type, **extra)
    resp = JsonRequestMiddleware(lambda r: None).process_request(req)
    return req, resp


def test_middleware_valid_json(rf):
    req, resp = _mw(rf, b'{"a": 1}')
    assert resp is None and req.JSON == {'a': 1}


def test_middleware_empty_body_gives_empty_dict(rf):
    req, resp = _mw(rf, b'')
    assert resp is None and req.JSON == {}


def test_middleware_malformed_json_400(rf):
    req, resp = _mw(rf, b'{nope')
    assert resp.status_code == 400


def test_middleware_non_json_content_type(rf):
    req, resp = _mw(rf, b'a=1', content_type='application/x-www-form-urlencoded')
    assert resp is None and req.JSON is None


def test_middleware_json_content_type_with_charset_is_still_json(rf):
    req, resp = _mw(rf, b'{"a": 1}', content_type='application/json; charset=utf-8')
    assert req.JSON == {'a': 1}


def test_middleware_text_json_not_parsed(rf):
    req, resp = _mw(rf, b'{"a": 1}', content_type='text/json')
    assert req.JSON is None


def test_middleware_json_list_body_crashes(rf):
    # NOTE: a JSON body that is not an object (e.g. a list or number) makes the
    # `'csrfmiddlewaretoken' in request.JSON` check misbehave: list -> fine (False),
    # number -> TypeError (500).
    req, resp = _mw(rf, b'[1]')
    assert req.JSON == [1]
    with pytest.raises(TypeError):
        _mw(rf, b'5')


def test_middleware_csrf_token_copied_to_header(rf, settings):
    req, _ = _mw(rf, b'{"csrfmiddlewaretoken": "abc"}')
    assert req.META[settings.CSRF_HEADER_NAME] == 'abc'


@pytest.mark.django_db
def test_malformed_json_end_to_end_400(client_a):
    r = client_a.post('/api/accounts/setnickname/', data='{bad', content_type='application/json')
    assert r.status_code == 400


@pytest.mark.django_db
def test_malformed_json_on_anonymous_endpoint_still_400(anon):
    # Middleware runs before the login check.
    r = anon.post('/api/accounts/setnickname/', data='{bad', content_type='application/json')
    assert r.status_code == 400


@pytest.mark.django_db
def test_empty_json_body_end_to_end(client_a):
    r = client_a.post('/api/accounts/setnickname/', content_type='application/json',
                      CONTENT_TYPE='application/json')
    assert r.status_code == 200
