from rest_framework import serializers

from .models import SimCollect


def _max_length(field):
    return SimCollect._meta.get_field(field).max_length


def semester_of(course_id):
    """SimCollect.semester is the part of the course id before the first '_'."""
    return course_id.split('_')[0]


class CourseCollectSerializer(serializers.Serializer):
    # max_length mirrors the model: MySQL/MariaDB raise DataError (500) when exceeded
    course_id = serializers.CharField(max_length=_max_length('course_id'))
    visible = serializers.BooleanField()

    def validate_course_id(self, value):
        if len(semester_of(value)) > _max_length('semester'):
            raise serializers.ValidationError('invalid semester prefix')
        return value
