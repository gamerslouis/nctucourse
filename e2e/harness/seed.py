# Executed with `manage.py shell` by harness/backend.mjs. Creates the e2e user and a bulletin.
from django.contrib.auth.models import User
from core.models import Bulletin

user, _ = User.objects.get_or_create(username='e2e_user', defaults={'email': 'e2e@example.com'})
if not Bulletin.objects.exists():
    Bulletin.objects.create(category=0, title='E2E 測試公告', content='公告內文 **粗體**', priority=1)
print(f'E2E_USER_PK={user.pk}')
