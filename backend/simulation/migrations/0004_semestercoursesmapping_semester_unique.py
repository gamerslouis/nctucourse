from django.db import migrations, models


def dedupe_semesters(apps, schema_editor):
    # Keep the newest (highest id) row per semester: it is the one the API has always served.
    Mapping = apps.get_model('simulation', 'SemesterCoursesMapping')
    keep = {}
    for pk, semester in Mapping.objects.order_by('id').values_list('id', 'semester'):
        keep[semester] = pk
    Mapping.objects.exclude(id__in=keep.values()).delete()


class Migration(migrations.Migration):

    dependencies = [
        ('simulation', '0003_usertimetableexporttheme'),
    ]

    operations = [
        migrations.RunPython(dedupe_semesters, migrations.RunPython.noop),
        migrations.AlterField(
            model_name='semestercoursesmapping',
            name='semester',
            field=models.CharField(max_length=5, unique=True),
        ),
    ]
