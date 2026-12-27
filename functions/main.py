import firebase_admin
from firebase_functions import https_fn, options

from dxf_generator import generate

firebase_admin.initialize_app()

# Keep in sync with ALLOWED_ROLES in src/app/api/utils/authz.ts
ALLOWED_ROLES = {'admin', 'editor'}


@https_fn.on_call(region='europe-west1', memory=options.MemoryOption.MB_512)
def generate_dxf(req: https_fn.CallableRequest) -> dict:
    if req.auth is None:
        raise https_fn.HttpsError(https_fn.FunctionsErrorCode.UNAUTHENTICATED, 'Unauthorized')
    if req.auth.token.get('role') not in ALLOWED_ROLES:
        raise https_fn.HttpsError(https_fn.FunctionsErrorCode.PERMISSION_DENIED, 'Forbidden')
    if not isinstance(req.data, dict) or not isinstance(req.data.get('files'), list):
        raise https_fn.HttpsError(https_fn.FunctionsErrorCode.INVALID_ARGUMENT, '"files" must be a list')

    return {'dxf': generate(req.data)}
