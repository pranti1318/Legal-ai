"""
Grok-Powered PDF Analyzer
Uses xAI's Grok API (OpenAI-compatible) for legal PDF analysis
PDF text is extracted first via PyPDF2 / OCR, then sent to Grok
"""

import io
import json
import os
import re
import sys
from typing import TYPE_CHECKING, Any, Dict, List, Optional

if TYPE_CHECKING:
    from openai import OpenAI as _OpenAI

# Fix Windows console encoding for unicode characters.
# Guard: only wrap if the stream is NOT already a TextIOWrapper with utf-8
# (avoids double-wrapping on uvicorn hot-reload which closes the old buffer).
if sys.platform == "win32":
    try:
        if (
            hasattr(sys.stdout, "buffer")
            and getattr(sys.stdout, "encoding", "").lower() != "utf-8"
        ):
            sys.stdout = io.TextIOWrapper(
                sys.stdout.buffer, encoding="utf-8", errors="replace"
            )
    except Exception:
        pass
    try:
        if (
            hasattr(sys.stderr, "buffer")
            and getattr(sys.stderr, "encoding", "").lower() != "utf-8"
        ):
            sys.stderr = io.TextIOWrapper(
                sys.stderr.buffer, encoding="utf-8", errors="replace"
            )
    except Exception:
        pass

# Try to import OpenAI (Grok uses OpenAI-compatible API)
try:
    from openai import OpenAI

    OPENAI_SDK_AVAILABLE = True
except ImportError:
    OPENAI_SDK_AVAILABLE = False
    print("[WARN] openai package not found. Install with: pip install openai")

# Try PyPDF2 for text extraction
try:
    import PyPDF2

    PYPDF2_AVAILABLE = True
except ImportError:
    PYPDF2_AVAILABLE = False
    print("[WARN] PyPDF2 not found. Install with: pip install PyPDF2")


# ─── API endpoint constants ──────────────────────────────────────────────────
# xAI Grok models (api.x.ai)  — key starts with "xai-"
XAI_GROK_MODELS = [
    "grok-3-latest",
    "grok-3",
    "grok-3-mini-latest",
    "grok-3-mini",
    "grok-2-latest",
    "grok-2",
]
XAI_BASE_URL = "https://api.x.ai/v1"
XAI_DEFAULT_MODEL = "grok-3-latest"

# Groq models (api.groq.com) — key starts with "gsk_"
GROQ_MODELS = [
    "llama-3.3-70b-versatile",
    "llama-3.1-70b-versatile",
    "llama3-70b-8192",
    "mixtral-8x7b-32768",
]
GROQ_BASE_URL = "https://api.groq.com/openai/v1"
GROQ_DEFAULT_MODEL = "llama-3.3-70b-versatile"


def _detect_provider(api_key: str):
    """Detect if key is for xAI Grok or Groq and return (base_url, default_model, provider_name)."""
    if api_key.startswith("gsk_"):
        return GROQ_BASE_URL, GROQ_DEFAULT_MODEL, "Groq"
    elif api_key.startswith("xai-"):
        return XAI_BASE_URL, XAI_DEFAULT_MODEL, "xAI Grok"
    else:
        # Default to xAI if unknown
        return XAI_BASE_URL, XAI_DEFAULT_MODEL, "xAI Grok"


class GrokPDFAnalyzer:
    """
    Analyzes PDF legal documents using xAI's Grok API.
    Extracts text from PDFs first, then sends to Grok for:
      - Full document summary
      - Clause extraction with risk scoring
      - Overall document risk score
      - Live Q&A chatbot
    """

    def __init__(self, api_key: Optional[str] = None):
        self.api_key = (
            api_key
            or os.getenv("XAI_API_KEY")
            or os.getenv("GROK_API_KEY")
            or os.getenv("GROQ_API_KEY")
        )
        self.client: Any = None  # OpenAI client instance
        self.available = False
        self.provider_name = "Grok"

        if not self.api_key:
            print(
                "[WARN] XAI_API_KEY / GROK_API_KEY not set — Grok/Groq analyzer disabled"
            )
            print(
                "[INFO] Set XAI_API_KEY (xAI) or GROQ_API_KEY (Groq) in your .env file"
            )
            return

        if not OPENAI_SDK_AVAILABLE:
            print("[ERROR] openai package required. Run: pip install openai")
            return

        # Auto-detect provider from API key prefix
        base_url, default_model, self.provider_name = _detect_provider(self.api_key)

        # Allow override via env var
        env_model = os.getenv("GROK_MODEL", "")
        self.model_name = env_model if env_model else default_model

        try:
            self.client = OpenAI(
                api_key=self.api_key,
                base_url=base_url,
            )
            self.available = True
            print(
                f"[OK] {self.provider_name} Analyzer initialized (model: {self.model_name}, endpoint: {base_url})"
            )
        except Exception as e:
            print(f"[ERROR] Failed to initialize {self.provider_name} client: {e}")

    # ──────────────────────────────────────────────────────────────────────────
    # Public: Analyze PDF bytes → full analysis dict
    # ──────────────────────────────────────────────────────────────────────────

    def analyze_pdf(
        self, pdf_bytes: bytes, filename: str = "document.pdf"
    ) -> Dict[str, Any]:
        """
        Main entry point. Extracts text from PDF then sends to Grok.
        Returns a structured analysis dict matching the app's AnalysisResult schema.
        """
        if not self.available:
            return {"error": "Grok analyzer not initialized", "available": False}

        # Step 1: Extract text
        text = self._extract_text(pdf_bytes)
        if not text or len(text.strip()) < 30:
            return {"error": "Could not extract readable text from the PDF"}

        print(f"[Grok] Extracted {len(text)} chars from {filename}")

        # Step 2: Send to Grok for full structured analysis
        return self._full_analysis(text, filename)

    def analyze_text(self, text: str, filename: str = "document") -> Dict[str, Any]:
        """Analyze plain text (used when OCR already extracted the text)."""
        if not self.available:
            return {"error": "Grok analyzer not initialized"}
        return self._full_analysis(text, filename)

    # ──────────────────────────────────────────────────────────────────────────
    # Public: Chat / Q&A
    # ──────────────────────────────────────────────────────────────────────────

    def chat(
        self,
        message: str,
        document_context: Dict[str, Any],
        chat_history: Optional[List[Dict[str, str]]] = None,
    ) -> str:
        """
        Live chatbot: answer user questions about the analysed document.
        `document_context` should contain 'analysis' and optionally 'ocrText'.
        """
        if not self.available:
            return "Grok is not available. Please check your XAI_API_KEY."

        if chat_history is None:
            chat_history = []

        analysis = document_context.get("analysis", {})
        ocr_text = document_context.get("ocrText", "")

        system_prompt = f"""You are an expert legal AI assistant helping a user understand their legal document.

Document Type: {analysis.get("documentType", "Legal Document")}
Summary: {analysis.get("summary", "Not available")}
Overall Risk Score: {analysis.get("overallRiskScore", "N/A")}/100

Key Clauses Found:
{self._format_clauses_for_prompt(analysis.get("clauses", [])[:8])}

Parties:
{self._format_parties_for_prompt(analysis.get("parties", []))}

Obligations:
{self._format_obligations_for_prompt(analysis.get("obligations", [])[:5])}

Recommendations:
{chr(10).join([f"- {r}" for r in analysis.get("recommendations", [])[:5]])}

Important: Give clear, plain-English answers. Explain legal jargon simply.
Base your answers ONLY on the document context provided above.
If unsure, say so clearly rather than making things up.
"""

        # Build messages: system + last 10 history turns + current message
        messages = [{"role": "system", "content": system_prompt}]
        for turn in (chat_history or [])[-10:]:
            role = turn.get("role", "user")
            content = turn.get("content", "")
            if role in ("user", "assistant") and content:
                messages.append({"role": role, "content": content})
        messages.append({"role": "user", "content": message})

        try:
            response = self.client.chat.completions.create(
                model=self.model_name,
                messages=messages,
                temperature=0.3,
                max_tokens=1024,
            )
            return response.choices[0].message.content.strip()
        except Exception as e:
            print(f"[Grok] Chat error: {e}")
            return f"I encountered an error processing your question. Please try again. (Error: {str(e)[:80]})"

    # ──────────────────────────────────────────────────────────────────────────
    # Public: Quick summary only
    # ──────────────────────────────────────────────────────────────────────────

    def summarize(self, pdf_bytes: bytes, filename: str = "document.pdf") -> str:
        """Return a 3-4 sentence plain-English summary of the document."""
        if not self.available:
            return "Grok analyzer not available."

        text = self._extract_text(pdf_bytes)
        if not text or len(text.strip()) < 30:
            return "Could not extract readable text from the PDF."

        prompt = f"""Read this legal document excerpt and provide a 3-4 sentence plain-English summary.
Include: document type, parties involved, main purpose, key financial terms if any, and one notable risk.

Document:
{text[:8000]}

Provide ONLY the summary paragraph, no headings or bullet points."""

        try:
            response = self.client.chat.completions.create(
                model=self.model_name,
                messages=[
                    {
                        "role": "system",
                        "content": "You are a concise legal document summarizer.",
                    },
                    {"role": "user", "content": prompt},
                ],
                temperature=0.2,
                max_tokens=300,
            )
            return response.choices[0].message.content.strip()
        except Exception as e:
            print(f"[Grok] Summarize error: {e}")
            return "Unable to generate summary."

    # ──────────────────────────────────────────────────────────────────────────
    # Private: Core analysis
    # ──────────────────────────────────────────────────────────────────────────

    def _full_analysis(self, text: str, filename: str) -> Dict[str, Any]:
        """Send extracted text to Grok and parse structured JSON response."""
        prompt = self._build_analysis_prompt(text)

        try:
            response = self.client.chat.completions.create(
                model=self.model_name,
                messages=[
                    {
                        "role": "system",
                        "content": (
                            "You are an expert legal document analyst. "
                            "You ALWAYS return valid JSON only. No markdown, no commentary."
                        ),
                    },
                    {"role": "user", "content": prompt},
                ],
                temperature=0.1,
                max_tokens=4096,
            )
            raw = response.choices[0].message.content.strip()
            print(f"[Grok] Raw response length: {len(raw)} chars")
            return self._parse_response(raw)

        except Exception as e:
            print(f"[Grok] Analysis error: {e}")
            return {
                "error": str(e),
                "summary": "Grok API error during analysis.",
                "documentType": "Unknown",
                "clauses": [],
                "keyTerms": [],
                "parties": [],
                "dates": {"effective": None, "expiry": None, "important": []},
                "obligations": [],
                "penalties": [],
                "overallRiskScore": 0,
                "recommendations": ["Please try again."],
                "grokPowered": False,
            }

    def _build_analysis_prompt(self, text: str) -> str:
        truncated = text[:14000]  # Grok 3 supports 131k context, but keep concise
        return f"""Analyze this legal document and return ONLY a valid JSON object.
Do NOT use markdown code fences. Return raw JSON only.

Required JSON structure:
{{
  "summary": "3-5 sentence plain-English summary of the document: what it is, who the parties are, main purpose, key financial terms, and major risks",
  "documentType": "Specific document type (e.g. Employment Agreement, NDA, Service Agreement, Lease Agreement, Loan Agreement)",
  "clauses": [
    {{
      "type": "Clause name (e.g. Termination, Confidentiality, Liability, Non-Compete, Payment, Arbitration, Penalty)",
      "content": "Exact verbatim quote from the document for this clause (up to 400 chars)",
      "riskLevel": "high | medium | low",
      "explanation": "Plain-English explanation of what this clause means and why it matters to the reader"
    }}
  ],
  "keyTerms": [
    {{ "term": "legal term", "definition": "plain English definition" }}
  ],
  "parties": [
    {{ "role": "Party role (e.g. Employer, Employee, Service Provider, Client, Landlord, Tenant)", "name": "Party name from document" }}
  ],
  "dates": {{
    "effective": "effective/start date if found, else null",
    "expiry": "end/expiry date if found, else null",
    "important": ["list of other important dates mentioned"]
  }},
  "obligations": [
    {{
      "party": "party name or role",
      "description": "what they are obligated to do",
      "deadline": "deadline if mentioned, else null"
    }}
  ],
  "penalties": [
    {{
      "condition": "what triggers the penalty",
      "consequence": "what happens / what is owed",
      "severity": "high | medium | low"
    }}
  ],
  "overallRiskScore": <integer 0-100 where 0=very safe, 100=extremely risky>,
  "recommendations": [
    "Actionable recommendation 1",
    "Actionable recommendation 2",
    "Actionable recommendation 3"
  ],
  "analysisMethod": "Grok AI Full Analysis",
  "grokPowered": true
}}

Rules:
- Extract AT LEAST 5 clauses if present
- overallRiskScore must be a number between 0 and 100
- Be specific to THIS document's actual content
- Do NOT fabricate content not in the document
- Return ONLY the JSON object, nothing else

Document text:
{truncated}
"""

    # ──────────────────────────────────────────────────────────────────────────
    # Private: Text extraction
    # ──────────────────────────────────────────────────────────────────────────

    def _extract_text(self, pdf_bytes: bytes) -> str:
        """Extract text from PDF bytes using PyPDF2."""
        if not PYPDF2_AVAILABLE or not PyPDF2:
            print("[WARN] PyPDF2 not available — returning empty text")
            return ""
        try:
            reader = PyPDF2.PdfReader(io.BytesIO(pdf_bytes))
            pages_text = []
            for i, page in enumerate(reader.pages):
                try:
                    page_text = page.extract_text()
                    if page_text:
                        pages_text.append(page_text)
                except Exception as pe:
                    print(f"[Grok] Page {i} extraction error: {pe}")
            return "\n".join(pages_text).strip()
        except Exception as e:
            print(f"[Grok] PDF text extraction error: {e}")
            return ""

    # ──────────────────────────────────────────────────────────────────────────
    # Private: JSON parsing
    # ──────────────────────────────────────────────────────────────────────────

    def _parse_response(self, raw: str) -> Dict[str, Any]:
        """Parse Grok's JSON response into a structured dict."""
        # Strip markdown fences if present
        cleaned = re.sub(r"^```(?:json)?\s*", "", raw, flags=re.MULTILINE)
        cleaned = re.sub(r"\s*```\s*$", "", cleaned, flags=re.MULTILINE).strip()

        # Try direct JSON parse
        try:
            parsed = json.loads(cleaned)
            parsed["grokPowered"] = True
            parsed["analysisMethod"] = "Grok AI Full Analysis"
            return self._ensure_schema(parsed)
        except json.JSONDecodeError:
            pass

        # Try extracting JSON object from mixed text
        match = re.search(r"\{[\s\S]*\}", cleaned)
        if match:
            try:
                parsed = json.loads(match.group())
                parsed["grokPowered"] = True
                parsed["analysisMethod"] = "Grok AI Full Analysis"
                return self._ensure_schema(parsed)
            except json.JSONDecodeError:
                pass

        # Last resort: return raw text as summary
        print(f"[Grok] Could not parse JSON response. Raw: {cleaned[:200]}")
        return self._ensure_schema(
            {
                "summary": cleaned[:500]
                if cleaned
                else "Analysis completed but response was not structured.",
                "grokPowered": True,
            }
        )

    def _ensure_schema(self, data: Dict[str, Any]) -> Dict[str, Any]:
        """Ensure all required fields exist with defaults."""
        defaults = {
            "summary": "No summary available.",
            "documentType": "Legal Document",
            "clauses": [],
            "keyTerms": [],
            "parties": [],
            "dates": {"effective": None, "expiry": None, "important": []},
            "obligations": [],
            "penalties": [],
            "overallRiskScore": 50,
            "recommendations": [],
            "expertSuggestions": None,
            "analysisMethod": "Grok AI Full Analysis",
            "grokPowered": True,
        }
        for key, val in defaults.items():
            if key not in data:
                data[key] = val

        # Clamp risk score to 0-100
        try:
            data["overallRiskScore"] = max(0, min(100, int(data["overallRiskScore"])))
        except (TypeError, ValueError):
            data["overallRiskScore"] = 50

        return data

    # ──────────────────────────────────────────────────────────────────────────
    # Private: Prompt helpers
    # ──────────────────────────────────────────────────────────────────────────

    def _format_clauses_for_prompt(self, clauses: List[Dict]) -> str:
        if not clauses:
            return "  None found"
        lines = []
        for c in clauses:
            lines.append(
                f"  - [{c.get('riskLevel', '?').upper()}] {c.get('type', 'Clause')}: "
                f"{c.get('explanation', c.get('content', ''))[:150]}"
            )
        return "\n".join(lines)

    def _format_parties_for_prompt(self, parties: List[Dict]) -> str:
        if not parties:
            return "  None identified"
        return "\n".join(
            [
                f"  - {p.get('role', 'Party')}: {p.get('name', 'Unknown')}"
                for p in parties
            ]
        )

    def _format_obligations_for_prompt(self, obligations: List[Dict]) -> str:
        if not obligations:
            return "  None identified"
        return "\n".join(
            [
                f"  - {o.get('party', 'Party')}: {o.get('description', '')[:120]}"
                for o in obligations
            ]
        )

    # ──────────────────────────────────────────────────────────────────────────
    # Public: Health check
    # ──────────────────────────────────────────────────────────────────────────

    def test_connection(self) -> Dict[str, Any]:
        """Test the Grok API connection with a minimal call."""
        if not self.available:
            return {"success": False, "error": "Grok client not initialized"}
        try:
            response = self.client.chat.completions.create(
                model=self.model_name,
                messages=[{"role": "user", "content": "Say: Grok is ready"}],
                max_tokens=20,
            )
            reply = response.choices[0].message.content.strip()
            return {"success": True, "response": reply, "model": self.model_name}
        except Exception as e:
            return {"success": False, "error": str(e), "model": self.model_name}
