"""The body of `POST /error-reports`: its shape and strict types. Which values are accepted
is the domain's to say.

A field the body does not have is ignored, never refused: a 422 would echo the key the
client chose.
"""

from typing import Self

from pydantic import BaseModel, Field, StrictInt, StrictStr, model_validator

from app.error_records.domain.front_report import MAX_FRAMES, Frame, FrontReport


class FrameIn(BaseModel):
    chunk: StrictStr
    line: StrictInt
    column: StrictInt


class FrontReportIn(BaseModel):
    kind: StrictStr
    route: StrictStr
    release: StrictStr
    # The bound stops a huge list early; the domain still holds the rule.
    frames: list[FrameIn] = Field(max_length=MAX_FRAMES)

    def to_front_report(self) -> FrontReport:
        frames = tuple(Frame(frame.chunk, frame.line, frame.column) for frame in self.frames)
        return FrontReport(self.kind, self.route, self.release, frames)

    @model_validator(mode="after")
    def _keeps_the_domain_s_rules(self) -> Self:
        # Built here so that a broken rule is a 422, not a failure of the endpoint.
        self.to_front_report()
        return self
