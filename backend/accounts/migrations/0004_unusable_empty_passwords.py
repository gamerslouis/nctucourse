from concurrent.futures import ThreadPoolExecutor
from itertools import islice

from django.conf import settings
from django.contrib.auth.hashers import check_password, make_password
from django.db import migrations

BATCH = 500


def _is_empty_password(pk_and_hash):
    pk, encoded = pk_and_hash
    return pk if check_password('', encoded) else None


def make_empty_passwords_unusable(apps, schema_editor):
    # OAuth users were once created with create_user(name, email, ''), which stores a usable
    # hash of the empty string. Verifying a hash is deliberately slow (PBKDF2), so check in
    # parallel (hashlib releases the GIL). Staff/superusers and every password that is not
    # exactly '' are left alone.
    User = apps.get_model(settings.AUTH_USER_MODEL)
    candidates = (
        User.objects.filter(is_staff=False, is_superuser=False)
        .exclude(password__startswith='!')  # already unusable
        .values_list('pk', 'password')
    )
    with ThreadPoolExecutor() as pool:
        rows = candidates.iterator(chunk_size=BATCH)
        while chunk := list(islice(rows, BATCH)):
            pks = [pk for pk in pool.map(_is_empty_password, chunk) if pk is not None]
            if pks:
                users = list(User.objects.filter(pk__in=pks))
                for user in users:
                    user.password = make_password(None)  # same as set_unusable_password()
                User.objects.bulk_update(users, ['password'])


class Migration(migrations.Migration):

    dependencies = [
        ('accounts', '0003_profile'),
        ('auth', '0012_alter_user_first_name_max_length'),
    ]

    operations = [
        migrations.RunPython(make_empty_passwords_unusable, migrations.RunPython.noop),
    ]
