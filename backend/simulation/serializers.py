from rest_framework import serializers

import math

from .models import SimCollect, SimCustomCourse


def max_length(model, field):
    return model._meta.get_field(field).max_length


def _max_length(field):
    return max_length(SimCollect, field)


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


class CustomCourseSerializer(serializers.Serializer):
    # max_length mirrors the model, as above
    id = serializers.IntegerField(read_only=True)
    name = serializers.CharField(max_length=max_length(SimCustomCourse, 'name'))
    teacher = serializers.CharField(max_length=max_length(SimCustomCourse, 'teacher'),
                                    allow_blank=True, required=False, default='')
    # Old-style time code, e.g. "3EF,4GH": each segment is a weekday 1-7
    # followed by one or more section letters. Anything else breaks the timetable.
    time = serializers.RegexField(r'^(?:[1-7][MNABCDXEFGHYIJKL]+(?:,[1-7][MNABCDXEFGHYIJKL]+)*)?$',
                                  max_length=max_length(SimCustomCourse, 'time'),
                                  allow_blank=True, required=False, default='')
    # "-" and "," are separators inside a course's time string
    room = serializers.RegexField(r'^[^,-]*$', max_length=max_length(SimCustomCourse, 'room'),
                                  allow_blank=True, required=False, default='')
    credit = serializers.FloatField(min_value=0, max_value=99, required=False, default=0)
    color = serializers.RegexField(r'^#[0-9a-fA-F]{6}$', required=False, default='#aebed1')
    visible = serializers.BooleanField(required=False, default=True)

    def validate_credit(self, value):
        # json.loads accepts NaN, which slips past the min/max comparisons
        if not math.isfinite(value):
            raise serializers.ValidationError('credit must be a finite number')
        return value
