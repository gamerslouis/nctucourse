from django.http import JsonResponse

BODY_METHODS = ('POST', 'PUT', 'PATCH', 'DELETE')


class JsonBodyRequiredMixin:
    """Answer 400 when a request that carries a body is not application/json.

    JsonRequestMiddleware leaves request.JSON as None for other content types, which
    views that read request.JSON would turn into an AttributeError (500).
    Place it after LoginRequiredMixin so anonymous users are still redirected first.
    """

    def dispatch(self, request, *args, **kwargs):
        if request.method in BODY_METHODS and request.JSON is None:
            return JsonResponse({'error': 'Content-Type must be application/json'}, status=400)
        return super().dispatch(request, *args, **kwargs)
