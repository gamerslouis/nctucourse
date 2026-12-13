import datetime

import pytest
from django.utils import timezone

from core.models import Bulletin
from tests.conftest import post_json

pytestmark = pytest.mark.django_db


def mk(**kw):
    kw.setdefault('category', 0)
    kw.setdefault('title', 't')
    return Bulletin.objects.create(**kw)


def test_empty_bulletins(anon):
    assert anon.get('/api/bulletins/').json() == {'bulletins': []}


def test_bulletin_shape_and_empty_content_omitted(anon):
    b = mk(title='Hello', content='', category=2, priority=5)
    got = anon.get('/api/bulletins/').json()['bulletins']
    assert got == [{'title': 'Hello', 'timestamp': timezone.localtime(b.last_updated_time).strftime('%y/%m/%d'),
                    'type': 2, 'priority': 5}]
    mk(title='C', content='body')
    assert 'content' in anon.get('/api/bulletins/').json()['bulletins'][1]


def test_bulletins_all_returned_in_pk_order_no_visibility_filter(anon):
    # NOTE: no ordering in the view/Meta and no visibility/priority filtering: every
    # bulletin is returned in DB (insertion) order; `priority` is only passed through.
    mk(title='low', priority=0)
    mk(title='high', priority=100)
    mk(title='mid', priority=50)
    got = anon.get('/api/bulletins/').json()['bulletins']
    assert [b['title'] for b in got] == ['low', 'high', 'mid']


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


@pytest.mark.parametrize('body', [b'[1]', b'5', b'1.5', b'true', b'null', b'"x"'])
def test_middleware_non_object_json_body_is_400(rf, body):
    # a JSON body that is not an object used to crash (number -> TypeError) or break the views later
    req, resp = _mw(rf, body)
    assert resp.status_code == 400
    assert b'object' in resp.content


def test_non_object_json_end_to_end_400(client_a):
    assert post_json(client_a, '/api/accounts/setnickname/', '5').status_code == 400
    assert post_json(client_a, '/api/accounts/courses_history/', '[1]').status_code == 400


def test_middleware_csrf_token_copied_to_header(rf, settings):
    req, _ = _mw(rf, b'{"csrfmiddlewaretoken": "abc"}')
    assert req.META[settings.CSRF_HEADER_NAME] == 'abc'


def test_malformed_json_end_to_end_400(client_a):
    r = post_json(client_a, '/api/accounts/setnickname/', '{bad')
    assert r.status_code == 400


def test_malformed_json_on_anonymous_endpoint_still_400(anon):
    # Middleware runs before the login check.
    r = post_json(anon, '/api/accounts/setnickname/', '{bad')
    assert r.status_code == 400


def test_empty_json_body_end_to_end(client_a):
    r = client_a.post('/api/accounts/setnickname/', content_type='application/json',
                      CONTENT_TYPE='application/json')
    assert r.status_code == 200
