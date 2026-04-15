# backend/translator.py
# Handles all translation API calls using Python's built-in urllib

import urllib.request
import urllib.parse
import urllib.error
import json


def translate_text(text: str, source: str, target: str) -> dict:
    """
    Translate text using the MyMemory API.

    Args:
        text   : Text to translate (max 500 chars per chunk)
        source : ISO lang code e.g. 'en', or 'auto' for auto-detect
        target : ISO lang code e.g. 'es'

    Returns:
        {
            "success":    True/False,
            "translated": "...",
            "detected":   "en" or None,
            "error":      "..." or None,
        }
    """
    if source != "auto" and source == target:
        return {"success": True, "translated": text, "detected": None}

    src = "auto" if source == "auto" else source
    chunks = _split_text(text, max_length=499)
    translated_parts = []
    detected_lang = None

    for chunk in chunks:
        result = _call_api(chunk, src, target)
        if not result["success"]:
            return result
        translated_parts.append(result["translated"])
        if result.get("detected") and not detected_lang:
            detected_lang = result["detected"]

    return {
        "success":    True,
        "translated": " ".join(translated_parts),
        "detected":   detected_lang,
        "error":      None,
    }


def _call_api(text: str, src: str, target: str) -> dict:
    """Make one API call to MyMemory for a single text chunk."""
    params = urllib.parse.urlencode({
        "q":        text,
        "langpair": f"{src}|{target}",
    })
    url = f"https://api.mymemory.translated.net/get?{params}"

    try:
        import ssl 
        context = ssl._create_unverified_context()

        with urllib.request.urlopen(url, timeout=30, context = context) as resp:
            data = json.loads(resp.read().decode("utf-8"))

        if data.get("responseStatus") != 200:
            return {
                "success": False,
                "error": data.get("responseMessage", "Translation failed"),
            }

        return {
            "success":    True,
            "translated": data["responseData"]["translatedText"],
            "detected":   data["responseData"].get("detectedLanguage"),
        }

    except urllib.error.URLError as e:
        return {"success": False, "error": f"Network error: {e.reason}"}
    except Exception as e:
        return {"success": False, "error": str(e)}


def _split_text(text: str, max_length: int = 499) -> list:
    """Split long text into chunks at sentence boundaries."""
    if len(text) <= max_length:
        return [text]

    chunks = []
    while text:
        if len(text) <= max_length:
            chunks.append(text)
            break
        split_at = max_length
        for sep in (". ", "! ", "? ", "\n", " "):
            pos = text.rfind(sep, 0, max_length)
            if pos != -1:
                split_at = pos + len(sep)
                break
        chunks.append(text[:split_at].strip())
        text = text[split_at:].strip()

    return [c for c in chunks if c]