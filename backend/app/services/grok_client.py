import os
import httpx
import logging
from dotenv import load_dotenv
from ..config import settings

load_dotenv()

log = logging.getLogger(__name__)

async def ask_xai(
    system_prompt: str,
    user_message: str,
    *,
    max_tokens: int = 1024,
    temperature: float = 0.2,
    json_mode: bool = False,
) -> str:
    """Send a chat completion request to xAI (Grok) API, falling back to Groq if not configured."""
    api_key = settings.xai_api_key.strip() if settings.xai_api_key else ""
    if not api_key:
        api_key = os.getenv("XAI_API_KEY", "").strip()

    use_groq = False
    if not api_key:
        # Fall back to Groq key
        api_key = os.getenv("GROQ_API_KEY", "").strip()
        if api_key:
            use_groq = True
        else:
            raise ValueError("Neither XAI_API_KEY nor GROQ_API_KEY is configured.")

    if use_groq:
        url = "https://api.groq.com/openai/v1/chat/completions"
        model = "llama-3.3-70b-versatile"
        log.info("Using Groq API fallback with model %s", model)
    else:
        url = settings.xai_api_url or "https://api.x.ai/v1/chat/completions"
        model = settings.xai_model or "grok-beta"
        log.info("Using xAI API with model %s", model)

    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }

    payload = {
        "model": model,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_message},
        ],
        "temperature": temperature,
        "max_tokens": max_tokens,
    }
    if json_mode:
        payload["response_format"] = {"type": "json_object"}

    async with httpx.AsyncClient(timeout=60.0) as client:
        response = await client.post(
            url,
            headers=headers,
            json=payload,
        )

        if response.status_code != 200:
            raise Exception(
                f"API Error {response.status_code}: {response.text}"
            )

        data = response.json()

    return data["choices"][0]["message"]["content"]

# Aliases to avoid breaking imports
ask_grok = ask_xai
ask_groq = ask_xai
