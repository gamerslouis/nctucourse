from django.conf import settings
from django.contrib.auth.hashers import make_password
from django.db import migrations


def make_non_staff_passwords_unusable(apps, schema_editor):
    # OAuth users were once created with create_user(name, email, ''), which stores a usable
    # hash of the empty string. Safe to fix without verifying any hash (PBKDF2 is slow):
    # a non-staff, non-superuser account has no way to get or use a real password in this
    # app (no password set/change/reset view; password login exists only in /admin/, which
    # requires is_staff; accounts are created by OAuth login / social auth only).
    # Staff and superusers may have real admin passwords and are left untouched.
    User = apps.get_model(settings.AUTH_USER_MODEL)
    User.objects.filter(is_staff=False, is_superuser=False).exclude(
        password__startswith='!'  # already unusable
    ).update(password=make_password(None))  # one shared '!'-prefixed marker is fine


class Migration(migrations.Migration):

    dependencies = [
        ('accounts', '0003_profile'),
        ('auth', '0012_alter_user_first_name_max_length'),
    ]

    operations = [
        migrations.RunPython(make_non_staff_passwords_unusable, migrations.RunPython.noop),
    ]
