"""Replaceable LLM provider boundary.

This module owns the provider abstraction so that the rest of the AI engine
can swap Google Gemini for another model (e.g. OpenAI, Anthropic, or a
local rule-based fallback) without touching the orchestration logic.
"""

from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Optional

from ai_engine.response.generator import LLMProvider

__all__ = [
    "LLMProvider",
    "GeminiProvider",
]
