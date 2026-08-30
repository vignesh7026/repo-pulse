import logging

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.pipeline import AnalysisError, analyze_repository
from app.schemas import AnalyzeRequest, AnalyzeResponse

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("repopulse")

app = FastAPI(title="RepoPulse Lite API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
async def health():
    return {"status": "ok"}


@app.post("/api/analyze", response_model=AnalyzeResponse)
async def analyze(request: AnalyzeRequest):
    try:
        result = await analyze_repository(
            repo_url=request.repo_url,
            github_token=request.github_token,
            llm_api_key=request.llm_api_key,
            llm_base_url=request.llm_base_url,
            llm_model=request.llm_model,
        )
        return result
    except AnalysisError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc
    except Exception:
        logger.exception("Unhandled error analyzing repository")
        raise HTTPException(
            status_code=500,
            detail="Something went wrong while analyzing this repository. Please try again.",
        )
