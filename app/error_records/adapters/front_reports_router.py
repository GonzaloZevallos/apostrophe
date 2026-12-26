"""`POST /error-reports`: a signed-in front reports an error of its own. It answers 204
whether the report is kept or dropped. The business, from the session only, is the limit's
key and nothing else."""

from typing import cast

from fastapi import APIRouter, Request

from app.accounts.adapters.deps import CurrentBusinessId
from app.error_records.adapters.front_reports_schemas import FrontReportIn
from app.error_records.application.front_reports import FrontReports

router = APIRouter(tags=["error records"])


@router.post("/error-reports", status_code=204)
def report_front_error(
    body: FrontReportIn, request: Request, business_id: CurrentBusinessId
) -> None:
    # `State` is untyped; `create_app` always assigns one.
    front_reports = cast(FrontReports, request.app.state.front_reports)
    front_reports.report(business_id, body.to_front_report())
