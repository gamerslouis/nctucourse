"""URL conf for the e2e suite: the real urls plus `/__e2e__/reset/`."""
from django.http import HttpResponse
from django.urls import path
from django.views.decorators.csrf import csrf_exempt

from nctucourse.urls import urlpatterns as app_urlpatterns


@csrf_exempt
def reset(request):
    """Delete all per-user data so every test starts from a blank account."""
    from accounts.models import CoursesHistory, Profile, TrialSimulationData
    from simulation.models import SimCollect, SimCustomCourse, UserTimeTableExportTheme

    SimCollect.objects.all().delete()
    SimCustomCourse.objects.all().delete()
    CoursesHistory.objects.all().delete()
    TrialSimulationData.objects.all().delete()
    UserTimeTableExportTheme.objects.all().delete()
    Profile.objects.update(nickname='')
    return HttpResponse(status=204)


urlpatterns = [path('__e2e__/reset/', reset)] + app_urlpatterns
