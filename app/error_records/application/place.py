"""The place of an Error record made from an exception: where in the app it happened.

It reads only each traceback frame's module and function, never the message, the repr or
a local variable, and carries no line number so an edit elsewhere in the file does not
split one failure into two.
"""

_APP = "app."
_NO_APP_FRAME = "outside-app"


def place_of(failure: BaseException) -> str:
    """Module and qualified name of the innermost `app.` frame of the traceback, or one
    fixed value when it has none."""
    place = _NO_APP_FRAME
    trace = failure.__traceback__
    while trace is not None:
        module = str(trace.tb_frame.f_globals.get("__name__", ""))
        if module.startswith(_APP):
            place = f"{module}.{trace.tb_frame.f_code.co_qualname}"
        trace = trace.tb_next
    return place
