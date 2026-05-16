"""
Gemini-Powered PDF Analyzer
Uses Google's Gemini API for native PDF analysis
Based on LegalEase-AI approach
"""

import base64
import io
import json
import os
import re
import sys
import tempfile
from pathlib import Path
from typing import Any, Dict, Optional

# Fix Windows console encoding for unicode characters.
# Guard: only wrap once — double-wrapping on uvicorn hot-reload closes the old
# buffer and causes "I/O operation on closed file" / lost sys.stderr crashes.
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

# Try to import the new google.genai package first (v1.x with Client API)
try:
    from google import genai as genai_new

    GEMINI_V2_AVAILABLE = True
    GEMINI_V1_AVAILABLE = False
    print("[INFO] Using google.genai package (v1.x Client API)")
except ImportError:
    GEMINI_V2_AVAILABLE = False
    # Try the old google.generativeai package
    try:
        import google.generativeai as genai_old

        GEMINI_V1_AVAILABLE = True
        print("[INFO] Using google.generativeai package (deprecated)")
        print("[WARN] Please upgrade to: pip install google-genai")
    except ImportError:
        GEMINI_V1_AVAILABLE = False
        print("[WARN] No Gemini package available")
        print("[INFO] Install with: pip install google-genai")

GEMINI_AVAILABLE = GEMINI_V2_AVAILABLE or GEMINI_V1_AVAILABLE


class GeminiPDFAnalyzer:
    """
    Analyzes PDF documents using Google's Gemini API.
    Supports both the new google.genai (Client API) and old google.generativeai.
    """

    def __init__(self, api_key: Optional[str] = None):
        """Initialize Gemini PDF Analyzer."""
        self.api_key = api_key or os.getenv("GEMINI_API_KEY")
        self.model = None
        self.model_name = None
        self.client = None  # For new API
        self._use_v2 = False

        if not self.api_key:
            print("[WARN] GEMINI_API_KEY not set")
            print("[INFO] Get your API key from: https://ai.google.dev/")
            return

        if not GEMINI_AVAILABLE:
            return

        # Model candidates in order of preference
        model_candidates = [
            "gemini-2.0-flash-lite",
            "gemini-2.0-flash-lite-001",
            "gemini-2.0-flash",
            "gemini-2.0-flash-001",
            "gemini-2.5-flash",
            "gemini-2.5-pro",
        ]

        if GEMINI_V2_AVAILABLE:
            # New API: use Client - no test call needed, just initialize
            try:
                self.client = genai_new.Client(api_key=self.api_key)
                # Use first model as default (will be validated on first actual call)
                self.model_name = "gemini-2.5-flash"
                self.model = True  # Flag that client is initialized
                self._use_v2 = True
                print(
                    f"[OK] Gemini PDF Analyzer initialized (new API, default model: {self.model_name})"
                )
            except Exception as e:
                print(f"[ERROR] Failed to initialize genai Client: {e}")

        if not self.model and GEMINI_V1_AVAILABLE:
            # Old API: use configure + GenerativeModel
            try:
                genai_old.configure(api_key=self.api_key)
                for model_name in model_candidates:
                    try:
                        self.model = genai_old.GenerativeModel(model_name)
                        self.model_name = model_name
                        self._use_v2 = False
                        print(
                            f"[OK] Gemini PDF Analyzer initialized with model: {model_name} (legacy API)"
                        )
                        break
                    except Exception as e:
                        print(f"[WARN] Model {model_name} not available: {e}")
            except Exception as e:
                print(f"[ERROR] Failed to initialize generativeai: {e}")

        if not self.model:
            print("[ERROR] No Gemini models available")

    def _generate_content(self, contents, model=None):
        """
        Unified generate_content that works with both API versions.

        Args:
            contents: List of content parts (text, pdf_part, etc.)
            model: Model name override

        Returns:
            Response text string
        """
        model_name = model or self.model_name

        if self._use_v2 and self.client:
            response = self.client.models.generate_content(
                model=model_name, contents=contents
            )
            return response.text
        else:
            # Old API: model.generate_content
            response = self.model.generate_content(contents)
            return response.text

    def _upload_file(self, file_path: str, mime_type: str = "application/pdf"):
        """Upload file - handles both API versions."""
        if self._use_v2 and self.client:
            uploaded = self.client.files.upload(
                file=file_path, config={"mime_type": mime_type}
            )
            return uploaded
        else:
            return genai_old.upload_file(file_path, mime_type=mime_type)

    def _delete_file(self, uploaded_file):
        """Delete uploaded file - handles both API versions."""
        try:
            if self._use_v2 and self.client:
                self.client.files.delete(name=uploaded_file.name)
            else:
                uploaded_file.delete()
        except Exception:
            pass

    def analyze_pdf(self, pdf_path: str) -> Dict[str, Any]:
        """Analyze a PDF document using Gemini's native PDF processing."""
        if not self.model:
            return {"error": "Gemini API not configured"}

        if not Path(pdf_path).exists():
            return {"error": f"PDF file not found: {pdf_path}"}

        print(f"[INFO] Analyzing PDF: {pdf_path}")

        try:
            print("[INFO] Uploading PDF to Gemini...")
            pdf_file = self._upload_file(pdf_path)

            prompt = self._create_analysis_prompt()

            print("[INFO] Generating analysis...")
            if self._use_v2 and self.client:
                response_text = self.client.models.generate_content(
                    model=self.model_name, contents=[pdf_file, prompt]
                ).text
            else:
                response = self.model.generate_content([pdf_file, prompt])
                response_text = response.text

            analysis = self._parse_gemini_response(response_text)
            self._delete_file(pdf_file)

            print("[OK] Analysis complete!")
            return analysis

        except Exception as e:
            print(f"[ERROR] Error: {e}")
            return {"error": str(e)}

    def analyze_pdf_inline(
        self, pdf_bytes: bytes, filename: str = "document.pdf"
    ) -> Dict[str, Any]:
        """Analyze PDF from bytes (for smaller PDFs < 50MB)."""
        if not self.model:
            return {"error": "Gemini API not configured"}

        print(f"[INFO] Analyzing PDF: {filename}")

        try:
            prompt = self._create_analysis_prompt()

            if isinstance(pdf_bytes, (bytes, bytearray)):
                pdf_b64 = base64.b64encode(pdf_bytes).decode("utf-8")
            else:
                pdf_b64 = pdf_bytes

            print(f"[INFO] Generating analysis with {self.model_name}...")

            if self._use_v2 and self.client:
                # New API: use Part with inline_data
                from google.genai import types as genai_types

                pdf_part = genai_types.Part.from_bytes(
                    data=pdf_bytes, mime_type="application/pdf"
                )
                response = self.client.models.generate_content(
                    model=self.model_name, contents=[pdf_part, prompt]
                )
                response_text = response.text
            else:
                # Old API: use inline_data dict
                pdf_part = {
                    "inline_data": {"mime_type": "application/pdf", "data": pdf_b64}
                }
                response = self.model.generate_content([pdf_part, prompt])
                response_text = response.text

            analysis = self._parse_gemini_response(response_text)
            print("[OK] Analysis complete!")
            return analysis

        except Exception as e:
            print(f"[ERROR] Gemini inline error: {e}")
            return self._analyze_pdf_via_upload(pdf_bytes, filename)

    def _create_analysis_prompt(self) -> str:
        """Create comprehensive analysis prompt for legal documents."""
        return """
You are an expert legal document analyzer specializing in Indian law. Analyze this PDF document comprehensively and provide a detailed JSON response.

**IMPORTANT: Return ONLY valid JSON, no markdown formatting, no code blocks, no explanations outside the JSON.**

Analyze the document and return the following structure:

{
  "summary": "A comprehensive 2-3 sentence summary of the document",
  "documentType": "The type of legal document (e.g., Employment Agreement, Service Agreement, NDA, Lease Agreement, etc.)",
  "parties": [
    {
      "role": "Party role (e.g., Employer, Employee, Client, Service Provider)",
      "name": "Party name if mentioned"
    }
  ],
  "clauses": [
    {
      "type": "Clause type (e.g., Termination, Liability Limitation, Confidentiality, Payment Terms, Indemnification, Non-Compete, IP Rights, Governing Law, Dispute Resolution)",
      "content": "The actual clause text (first 200 characters)",
      "riskLevel": "high, medium, or low",
      "explanation": "Why this clause matters and what to watch out for"
    }
  ],
  "keyTerms": [
    {
      "term": "Important defined term",
      "definition": "What it means in the context"
    }
  ],
  "dates": {
    "effective": "Effective date if mentioned",
    "expiry": "Expiry date if mentioned",
    "important": ["Other important dates"]
  },
  "obligations": [
    {
      "party": "Which party has the obligation",
      "description": "What they must do",
      "deadline": "When it must be done"
    }
  ],
  "penalties": [
    {
      "condition": "What triggers the penalty",
      "consequence": "What happens",
      "severity": "high, medium, or low"
    }
  ],
  "overallRiskScore": 45,
  "recommendations": [
    "Specific actionable recommendations for the reader"
  ],
  "redFlags": [
    "Any concerning clauses or terms that need immediate attention"
  ],
  "expertSuggestions": {
    "negotiationPoints": ["Points that could be negotiated"],
    "draftingTips": ["Improvements for clarity or fairness"],
    "legalTraps": ["Common pitfalls in this type of document"]
  },
  "indianLawContext": {
    "applicableLaws": ["Relevant Indian laws that apply"],
    "compliance": ["Compliance requirements under Indian law"],
    "jurisdiction": "Governing jurisdiction if mentioned"
  }
}

**Focus on:**
1. Identifying ALL important clauses, especially risky ones
2. Explaining legal terms in simple language
3. Highlighting red flags and unfair terms
4. Providing actionable recommendations
5. Indian law context and compliance
6. Risk assessment for each clause

**Risk Level Guidelines:**
- HIGH: Unlimited liability, waiver of rights, one-sided terms, harsh penalties
- MEDIUM: Standard clauses that need review, time-bound obligations
- LOW: Routine administrative clauses, standard definitions

Return ONLY the JSON object, nothing else.
"""

    def _analyze_pdf_via_upload(
        self, pdf_bytes: bytes, filename: str
    ) -> Dict[str, Any]:
        """Fallback: upload PDF to Gemini Files API and analyze."""
        try:
            print("[INFO] Trying Gemini Files API upload...")
            with tempfile.NamedTemporaryFile(delete=False, suffix=".pdf") as tmp:
                tmp.write(pdf_bytes)
                tmp_path = tmp.name
            try:
                pdf_file = self._upload_file(tmp_path, mime_type="application/pdf")
                prompt = self._create_analysis_prompt()

                if self._use_v2 and self.client:
                    response_text = self.client.models.generate_content(
                        model=self.model_name, contents=[pdf_file, prompt]
                    ).text
                else:
                    response = self.model.generate_content([pdf_file, prompt])
                    response_text = response.text

                self._delete_file(pdf_file)
                analysis = self._parse_gemini_response(response_text)
                print("[OK] Upload-based analysis complete!")
                return analysis
            finally:
                if os.path.exists(tmp_path):
                    os.remove(tmp_path)
        except Exception as e:
            print(f"[ERROR] Upload fallback error: {e}")
            return {"error": str(e)}

    def test_connection(self) -> Dict[str, Any]:
        """Test Gemini API connectivity."""
        if not self.model:
            return {
                "success": False,
                "error": "Model not initialized",
                "api_key_set": bool(self.api_key),
            }
        try:
            if self._use_v2 and self.client:
                response = self.client.models.generate_content(
                    model=self.model_name, contents="Reply with: GEMINI OK"
                )
                text = response.text.strip()
            else:
                response = self.model.generate_content("Reply with: GEMINI OK")
                text = response.text.strip()

            return {
                "success": True,
                "model": self.model_name,
                "response": text,
                "api_key_set": True,
                "api_version": "v2" if self._use_v2 else "v1",
            }
        except Exception as e:
            return {"success": False, "error": str(e), "model": self.model_name}

    def _parse_gemini_response(self, response_text: str) -> Dict[str, Any]:
        """Parse Gemini's response into structured data."""
        try:
            cleaned = response_text.strip()
            if cleaned.startswith("```"):
                match = re.search(r"```(?:json)?\s*(\{.*\})\s*```", cleaned, re.DOTALL)
                if match:
                    cleaned = match.group(1)
                else:
                    lines = cleaned.split("\n")
                    cleaned = "\n".join(lines[1:-1])

            analysis = json.loads(cleaned)
            analysis["mlPowered"] = False
            analysis["geminiPowered"] = True
            analysis["analysisMethod"] = "Gemini PDF Native Processing"
            return analysis

        except json.JSONDecodeError as e:
            print(f"[WARN] Failed to parse JSON: {e}")
            print(f"[DEBUG] Response: {response_text[:500]}")
            return {
                "summary": response_text[:500]
                if len(response_text) > 500
                else response_text,
                "documentType": "Legal Document",
                "geminiPowered": True,
                "error": "Failed to parse structured response",
                "rawResponse": response_text,
            }

    def analyze_pdf_with_questions(
        self, pdf_path: str, questions: list
    ) -> Dict[str, Any]:
        """Analyze PDF and answer specific questions."""
        if not self.model:
            return {"error": "Gemini API not configured"}
        try:
            pdf_file = self._upload_file(pdf_path)
            prompt = "Answer the following questions about this legal document:\n\n"
            for i, q in enumerate(questions, 1):
                prompt += f"{i}. {q}\n"
            prompt += "\nProvide clear, concise answers based on the document content."

            if self._use_v2 and self.client:
                response_text = self.client.models.generate_content(
                    model=self.model_name, contents=[pdf_file, prompt]
                ).text
            else:
                response = self.model.generate_content([pdf_file, prompt])
                response_text = response.text

            self._delete_file(pdf_file)
            return {
                "questions": questions,
                "answers": response_text,
                "geminiPowered": True,
            }
        except Exception as e:
            return {"error": str(e)}

    def extract_specific_clauses(
        self, pdf_path: str, clause_types: list
    ) -> Dict[str, Any]:
        """Extract specific types of clauses from PDF."""
        if not self.model:
            return {"error": "Gemini API not configured"}
        try:
            pdf_file = self._upload_file(pdf_path)
            clause_list = ", ".join(clause_types)
            prompt = f"""
Extract and analyze the following types of clauses from this document:
{clause_list}

For each clause found, provide:
1. The clause type
2. The full clause text
3. Risk level (high/medium/low)
4. Explanation of what it means

Return as JSON array.
"""
            if self._use_v2 and self.client:
                response_text = self.client.models.generate_content(
                    model=self.model_name, contents=[pdf_file, prompt]
                ).text
            else:
                response = self.model.generate_content([pdf_file, prompt])
                response_text = response.text

            self._delete_file(pdf_file)
            return {
                "requestedClauses": clause_types,
                "extractedClauses": response_text,
                "geminiPowered": True,
            }
        except Exception as e:
            return {"error": str(e)}


# Test the analyzer
if __name__ == "__main__":
    print("\n" + "=" * 60)
    print("  Gemini PDF Analyzer Test")
    print("=" * 60 + "\n")

    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        print("[ERROR] GEMINI_API_KEY not set")
        print("\nTo use Gemini PDF Analyzer:")
        print("1. Get API key from: https://ai.google.dev/")
        print("2. Set environment variable: GEMINI_API_KEY=your_key")
        print("3. Or add to .env file")
        exit(1)

    analyzer = GeminiPDFAnalyzer(api_key)

    test_pdf = "sample_contract.pdf"
    if Path(test_pdf).exists():
        print(f"Testing with: {test_pdf}\n")
        result = analyzer.analyze_pdf(test_pdf)
        print("\nAnalysis Result:")
        print(f"Document Type: {result.get('documentType', 'N/A')}")
        print(f"Risk Score: {result.get('overallRiskScore', 'N/A')}/100")
        print(f"Clauses Found: {len(result.get('clauses', []))}")
        print(f"\nSummary: {result.get('summary', 'N/A')}")
    else:
        print(f"[WARN] Test PDF not found: {test_pdf}")

    print("\n" + "=" * 60)
