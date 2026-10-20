import time
import threading
from typing import Dict, List, Optional
from fastapi import Request, HTTPException, Depends
from app.config import settings

class InMemoryRateLimiter:
    """
    Lightweight thread-safe sliding-window in-memory rate limiter.
    Zero Redis / external database requirement.
    Designed for hackathon PaaS containers (Hugging Face Spaces / Render).
    """
    def __init__(self):
        self._lock = threading.Lock()
        self._history: Dict[str, List[float]] = {}

    def get_client_ip(self, request: Request) -> str:
        # Check standard reverse proxy headers
        forwarded = request.headers.get("x-forwarded-for")
        if forwarded:
            # First IP in the list is the original client
            return forwarded.split(",")[0].strip()
        real_ip = request.headers.get("x-real-ip")
        if real_ip:
            return real_ip.strip()
        if request.client and request.client.host:
            return request.client.host.strip()
        return "127.0.0.1"

    def check(self, request: Request) -> None:
        client_ip = self.get_client_ip(request)
        now = time.time()
        window_1m = now - 60.0
        window_1h = now - 3600.0

        limit_1m = settings.RATE_LIMIT_AI_PER_MINUTE
        limit_1h = settings.RATE_LIMIT_AI_PER_HOUR

        with self._lock:
            timestamps = self._history.get(client_ip, [])
            # Prune records older than 1 hour
            timestamps = [t for t in timestamps if t > window_1h]

            # Count in last 60 seconds
            count_1m = sum(1 for t in timestamps if t > window_1m)
            if count_1m >= limit_1m:
                raise HTTPException(
                    status_code=429,
                    detail=f"Rate limit exceeded: Max {limit_1m} AI turns per minute per IP. Please pause for a moment."
                )

            # Count in last 1 hour
            if len(timestamps) >= limit_1h:
                raise HTTPException(
                    status_code=429,
                    detail=f"Rate limit exceeded: Max {limit_1h} AI turns per hour per IP."
                )

            # Append current turn and update
            timestamps.append(now)
            self._history[client_ip] = timestamps

    def reset_for_testing(self) -> None:
        with self._lock:
            self._history.clear()

rate_limiter = InMemoryRateLimiter()

def verify_app_token(request: Request) -> None:
    """
    Validates X-App-Security-Token header or ?token= query parameter.
    If APP_ACCESS_TOKEN is not configured on the server, validation is skipped
    (allowing zero-friction local development).
    """
    expected_token = settings.APP_ACCESS_TOKEN
    if not expected_token:
        # Open mode (local development without security token configured)
        return

    # Check header
    provided_token = request.headers.get("X-App-Security-Token")
    if not provided_token:
        # Fallback to query parameter (convenient for testing)
        provided_token = request.query_params.get("token")

    if not provided_token or provided_token.strip() != expected_token:
        raise HTTPException(
            status_code=403,
            detail="Access denied: Invalid or missing security token (X-App-Security-Token)."
        )

def verify_and_rate_limit_ai(request: Request) -> None:
    """
    Combined dependency for all AI-consuming endpoints:
    1. Validates App Security Token (blocks direct outside bots/scrapers).
    2. Validates Client IP Rate Limit (blocks rapid request floods).
    """
    verify_app_token(request)
    rate_limiter.check(request)

require_ai_access = Depends(verify_and_rate_limit_ai)
