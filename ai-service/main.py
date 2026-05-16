"""
AI Service for Legal Document Analysis
OCR and NLP Pipeline for Agreement Analysis
"""

import base64
import io
import os
import tempfile
from datetime import datetime
from typing import Any, Dict, List, Optional

# Load environment variables from .env file
from dotenv import load_dotenv

load_dotenv()

import json
import tempfile

import uvicorn
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from nlp_analyzer import NLPAnalyzer
from ocr_processor import OCRProcessor
from pydantic import BaseModel

# Try to import Grok PDF analyzer (primary)
try:
    from grok_pdf_analyzer import GrokPDFAnalyzer

    GROK_IMPORT_OK = True
except ImportError:
    GROK_IMPORT_OK = False
    print("WARNING: Grok PDF Analyzer not available")

# Try to import Gemini PDF analyzer (fallback)
try:
    from gemini_pdf_analyzer import GeminiPDFAnalyzer

    GEMINI_AVAILABLE = True
except ImportError:
    GEMINI_AVAILABLE = False
    print("WARNING: Gemini PDF Analyzer not available")

# Initialize FastAPI app
app = FastAPI(
    title="Legal Document AI Service",
    description="OCR and NLP analysis for legal documents",
    version="1.0.0",
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize processors
ocr_processor = OCRProcessor()
nlp_analyzer = NLPAnalyzer()

# Initialize Grok PDF analyzer (PRIMARY)
grok_analyzer = None
if GROK_IMPORT_OK:
    try:
        grok_analyzer = GrokPDFAnalyzer()
        if grok_analyzer.available:
            print("SUCCESS: Grok PDF Analyzer initialized (PRIMARY)")
        else:
            print(
                "WARNING: Grok PDF Analyzer loaded but not available (check XAI_API_KEY)"
            )
    except Exception as e:
        print(f"WARNING: Failed to initialize Grok: {e}")

# Initialize Gemini PDF analyzer (FALLBACK)
gemini_analyzer = None
if GEMINI_AVAILABLE:
    try:
        gemini_analyzer = GeminiPDFAnalyzer()
        print("SUCCESS: Gemini PDF Analyzer initialized (FALLBACK)")
    except Exception as e:
        print(f"WARNING: Failed to initialize Gemini: {e}")


# Active AI analyzer: prefer Grok, fallback to Gemini
def get_active_analyzer():
    """Return the best available AI analyzer."""
    if grok_analyzer and grok_analyzer.available:
        return grok_analyzer, "grok"
    if gemini_analyzer and gemini_analyzer.model:
        return gemini_analyzer, "gemini"
    return None, None


class DocumentAnalysisRequest(BaseModel):
    file: str  # Base64 encoded file
    fileName: str
    fileType: str


class ClauseInfo(BaseModel):
    type: str
    content: str
    riskLevel: str
    explanation: str


class PartyInfo(BaseModel):
    role: str
    name: str


class ObligationInfo(BaseModel):
    party: str
    description: str
    deadline: Optional[str] = None


class PenaltyInfo(BaseModel):
    condition: str
    consequence: str
    severity: str


class AnalysisResult(BaseModel):
    summary: str
    documentType: str
    clauses: List[ClauseInfo]
    keyTerms: List[Dict[str, str]]
    parties: List[PartyInfo]
    dates: Dict[str, Any]
    obligations: List[ObligationInfo]
    penalties: List[PenaltyInfo]
    overallRiskScore: int
    recommendations: List[str]
    expertSuggestions: Optional[Dict[str, List[str]]] = None


class DocumentAnalysisResponse(BaseModel):
    success: bool
    ocrText: str
    analysis: AnalysisResult
    processingTime: float


@app.get("/")
async def root():
    return {
        "service": "Legal Document AI Service",
        "version": "1.0.0",
        "endpoints": {"health": "/health", "analyze": "/analyze (POST)"},
    }


@app.get("/health")
async def health_check():
    return {
        "status": "healthy",
        "timestamp": datetime.now().isoformat(),
        "components": {
            "ocr": ocr_processor.is_available(),
            "nlp": nlp_analyzer.is_available(),
            "grok": grok_analyzer is not None and grok_analyzer.available,
            "grok_model": getattr(grok_analyzer, "model_name", None)
            if grok_analyzer
            else None,
            "gemini": gemini_analyzer is not None and gemini_analyzer.model is not None,
            "gemini_model": getattr(gemini_analyzer, "model_name", None)
            if gemini_analyzer
            else None,
            "active_ai": "grok"
            if (grok_analyzer and grok_analyzer.available)
            else ("gemini" if (gemini_analyzer and gemini_analyzer.model) else "none"),
        },
    }


@app.get("/gemini-status")
async def gemini_status(force_test: bool = False):
    """
    Check Gemini API status. Add ?force_test=true to run a live API call (costs quota).
    """
    if not GEMINI_AVAILABLE:
        return {
            "available": False,
            "reason": "google-generativeai package not installed",
            "fix": "pip install google-generativeai",
        }
    if not gemini_analyzer:
        return {
            "available": False,
            "reason": "Gemini analyzer failed to initialize",
            "api_key_set": bool(os.getenv("GEMINI_API_KEY")),
        }
    if not gemini_analyzer.model:
        return {
            "available": False,
            "reason": "No Gemini model could be loaded",
            "api_key_set": bool(os.getenv("GEMINI_API_KEY")),
        }

    base_status = {
        "available": True,
        "model": gemini_analyzer.model_name,
        "api_key_set": bool(os.getenv("GEMINI_API_KEY")),
        "pdf_analysis_ready": True,
        "note": "Model initialized successfully. Add ?force_test=true to run a live API test.",
    }

    if force_test:
        test_result = gemini_analyzer.test_connection()
        base_status["live_test"] = {
            "success": test_result.get("success"),
            "response": test_result.get("response"),
            "error": test_result.get("error"),
        }
        if not test_result.get("success"):
            base_status["available"] = False
            base_status["pdf_analysis_ready"] = False

    return base_status


@app.get("/grok-status")
async def grok_status(force_test: bool = False):
    """
    Check Grok (xAI) API status. Add ?force_test=true to run a live API call.
    """
    if not GROK_IMPORT_OK:
        return {
            "available": False,
            "reason": "grok_pdf_analyzer module not found",
            "fix": "Ensure grok_pdf_analyzer.py is in the ai-service folder",
        }
    if not grok_analyzer:
        return {
            "available": False,
            "reason": "Grok analyzer failed to initialize",
            "api_key_set": bool(os.getenv("XAI_API_KEY") or os.getenv("GROK_API_KEY")),
        }
    if not grok_analyzer.available:
        return {
            "available": False,
            "reason": "Grok client not ready — check XAI_API_KEY",
            "api_key_set": bool(os.getenv("XAI_API_KEY") or os.getenv("GROK_API_KEY")),
        }

    base_status = {
        "available": True,
        "model": grok_analyzer.model_name,
        "api_key_set": bool(os.getenv("XAI_API_KEY") or os.getenv("GROK_API_KEY")),
        "pdf_analysis_ready": True,
        "active_primary": True,
        "note": "Grok is active as PRIMARY analyzer. Add ?force_test=true to run a live API test.",
    }

    if force_test:
        test_result = grok_analyzer.test_connection()
        base_status["live_test"] = {
            "success": test_result.get("success"),
            "response": test_result.get("response"),
            "model": test_result.get("model"),
            "error": test_result.get("error"),
        }
        if not test_result.get("success"):
            base_status["available"] = False
            base_status["pdf_analysis_ready"] = False

    return base_status


@app.post("/analyze", response_model=DocumentAnalysisResponse)
async def analyze_document(request: DocumentAnalysisRequest):
    """
    Analyze a legal document using the best available method:
    - PDFs: Gemini native PDF processing (no OCR needed!)
    - Images: OCR + NLP analysis

    Gemini provides superior accuracy for PDFs by understanding the document
    structure, layout, and context without needing OCR.
    """
    start_time = datetime.now()

    try:
        # Decode base64 file
        file_bytes = base64.b64decode(request.file)

        # Determine if this is a PDF
        is_pdf = request.fileType == "pdf" or request.fileName.lower().endswith(".pdf")

        # STRATEGY 1: Use Grok (PRIMARY) for PDFs
        if is_pdf and grok_analyzer and grok_analyzer.available:
            print(f"[PDF] Using Grok AI analysis for: {request.fileName}")
            try:
                analysis = grok_analyzer.analyze_pdf(file_bytes, request.fileName)
                if "error" not in analysis:
                    processing_time = (datetime.now() - start_time).total_seconds()
                    return DocumentAnalysisResponse(
                        success=True,
                        ocrText="[Grok AI Native Analysis - Text extracted via PyPDF2]",
                        analysis=analysis,
                        processingTime=processing_time,
                    )
                else:
                    print(f"WARNING: Grok analysis failed: {analysis.get('error')}")
                    print("   Falling back to Gemini / OCR + NLP...")
            except Exception as e:
                print(f"WARNING: Grok error: {e}")
                print("   Falling back to Gemini / OCR + NLP...")

        # STRATEGY 2: Use Gemini for PDFs (FALLBACK, no OCR needed)
        if is_pdf and gemini_analyzer and gemini_analyzer.model:
            print(f"[PDF] Using Gemini native PDF processing for: {request.fileName}")
            try:
                analysis = gemini_analyzer.analyze_pdf_inline(
                    file_bytes, request.fileName
                )
                if "error" not in analysis:
                    processing_time = (datetime.now() - start_time).total_seconds()
                    return DocumentAnalysisResponse(
                        success=True,
                        ocrText="[Gemini Native PDF Processing - No OCR Required]",
                        analysis=analysis,
                        processingTime=processing_time,
                    )
                else:
                    print(f"WARNING: Gemini analysis failed: {analysis['error']}")
                    print("   Falling back to OCR + NLP...")
            except Exception as e:
                print(f"WARNING: Gemini error: {e}")
                print("   Falling back to OCR + NLP...")

        # STRATEGY 2: Use OCR + NLP (Fallback for images or if Gemini fails)
        print(f"[OCR] Using OCR + NLP processing for: {request.fileName}")

        # Create temporary file
        with tempfile.NamedTemporaryFile(
            delete=False, suffix=get_extension(request.fileName)
        ) as tmp_file:
            tmp_file.write(file_bytes)
            tmp_path = tmp_file.name

        try:
            # Step 1: OCR Processing
            ocr_text = ocr_processor.extract_text(tmp_path, request.fileType)

            # If OCR fails or returns too little text, return error response
            if not ocr_text or len(ocr_text.strip()) < 20:
                processing_time = (datetime.now() - start_time).total_seconds()

                return DocumentAnalysisResponse(
                    success=False,
                    ocrText="",
                    analysis={
                        "summary": "Unable to extract text from document. Please ensure the document is readable.",
                        "documentType": "Unknown",
                        "clauses": [],
                        "keyTerms": [],
                        "parties": [],
                        "dates": {"effective": None, "expiry": None, "important": []},
                        "obligations": [],
                        "penalties": [],
                        "overallRiskScore": 0,
                        "recommendations": [
                            "Try uploading a clearer document or different file format."
                        ],
                    },
                    processingTime=processing_time,
                )

            # Step 2: NLP Analysis (uses AI if available)
            analysis = nlp_analyzer.analyze(ocr_text)

            processing_time = (datetime.now() - start_time).total_seconds()

            return DocumentAnalysisResponse(
                success=True,
                ocrText=ocr_text,
                analysis=analysis,
                processingTime=processing_time,
            )

        finally:
            # Clean up temp file
            if os.path.exists(tmp_path):
                os.remove(tmp_path)

    except Exception as e:
        # Return error on exception
        print(f"Analysis error: {str(e)}")
        processing_time = (datetime.now() - start_time).total_seconds()

        return DocumentAnalysisResponse(
            success=False,
            ocrText="",
            analysis={
                "summary": f"Analysis failed: {str(e)[:100]}",
                "documentType": "Unknown",
                "clauses": [],
                "keyTerms": [],
                "parties": [],
                "dates": {"effective": None, "expiry": None, "important": []},
                "obligations": [],
                "penalties": [],
                "overallRiskScore": 0,
                "recommendations": [
                    "Please try again or contact support if the issue persists."
                ],
            },
            processingTime=processing_time,
        )


@app.post("/analyze-stream")
async def analyze_stream(request: DocumentAnalysisRequest):
    """
    2-Stage streaming analysis via Server-Sent Events (SSE).
    Stage 1: Gemini generates a real summary of the actual uploaded document.
    Stage 2: AI extracts and streams each clause individually in real-time.
    """

    async def event_stream():
        import asyncio
        import re as _re

        def sse(event_type: str, data: dict) -> str:
            return f"event: {event_type}\ndata: {json.dumps(data)}\n\n"

        try:
            file_bytes = base64.b64decode(request.file)
            document_text = ""
            gemini_summary = None
            gemini_doc_type = "Legal Document"
            gemini_clauses = []
            overall_risk_score = 50
            use_gemini_for_analysis = False

            # ─── STAGE 1: Gemini Summary ──────────────────────────────────────
            # ─── Determine AI engine to use ───────────────────────────────
            use_grok = grok_analyzer is not None and grok_analyzer.available
            use_gemini = (
                gemini_analyzer is not None and gemini_analyzer.model is not None
            )

            if use_grok:
                yield sse(
                    "stage",
                    {"stage": 1, "message": "Grok AI is reading your document..."},
                )
            else:
                yield sse(
                    "stage",
                    {"stage": 1, "message": "Gemini is reading your document..."},
                )

            # ─── Try Grok first ───────────────────────────────────────────
            if use_grok:
                try:
                    is_pdf_stream = (
                        request.fileType == "pdf"
                        or request.fileName.lower().endswith(".pdf")
                    )
                    if is_pdf_stream:
                        grok_result = grok_analyzer.analyze_pdf(
                            file_bytes, request.fileName
                        )
                    else:
                        # For images, extract via OCR first then use Grok text analysis
                        with tempfile.NamedTemporaryFile(
                            delete=False, suffix=get_extension(request.fileName)
                        ) as tmp_img:
                            tmp_img.write(file_bytes)
                            tmp_img_path = tmp_img.name
                        try:
                            ocr_text_for_grok = (
                                ocr_processor.extract_text(
                                    tmp_img_path, request.fileType
                                )
                                or ""
                            )
                        finally:
                            if os.path.exists(tmp_img_path):
                                os.remove(tmp_img_path)
                        grok_result = grok_analyzer.analyze_text(
                            ocr_text_for_grok, request.fileName
                        )

                    if "error" not in grok_result:
                        gemini_summary = grok_result.get("summary", "")
                        gemini_doc_type = grok_result.get(
                            "documentType", "Legal Document"
                        )
                        document_text = grok_result.get("documentText", "") or ""
                        gemini_clauses = grok_result.get("clauses", [])
                        overall_risk_score = grok_result.get("overallRiskScore", 50)
                        use_gemini_for_analysis = True
                        print(f"[Grok] Stream analysis OK: {gemini_doc_type}")
                        # Emit summary immediately
                        yield sse(
                            "summary",
                            {
                                "summary": gemini_summary,
                                "documentType": gemini_doc_type,
                                "grokPowered": True,
                                "geminiPowered": False,
                            },
                        )
                        # Stream clauses
                        yield sse(
                            "stage",
                            {
                                "stage": 2,
                                "message": "Streaming clauses from Grok AI...",
                            },
                        )
                        for i, clause in enumerate(gemini_clauses):
                            await asyncio.sleep(0.05)
                            yield sse(
                                "clause",
                                {
                                    "index": i,
                                    "clause": clause,
                                    "total": len(gemini_clauses),
                                },
                            )
                        # Final full analysis
                        grok_result["analysisMethod"] = "Grok AI Full Analysis"
                        grok_result["grokPowered"] = True
                        grok_result["geminiPowered"] = False
                        yield sse("analysis", grok_result)
                        yield sse(
                            "done",
                            {"message": "Analysis complete! (Powered by Grok AI)"},
                        )
                        return
                    else:
                        print(
                            f"[Grok] Stream error: {grok_result.get('error')} — falling back to Gemini"
                        )
                except Exception as grok_ex:
                    print(
                        f"[Grok] Stream exception: {grok_ex} — falling back to Gemini"
                    )

            if use_gemini:
                try:
                    # Use the analyzer's unified method for PDF inline analysis
                    analysis_prompt = """
You are an expert legal document analyzer. Read this document carefully and return
ONLY a JSON object with these exact fields:

{
  "summary": "3-5 sentence plain-English summary describing what this document is, who the parties are, the main purpose, key financial terms, and notable risks",
  "documentType": "Specific type (e.g. Employment Agreement, Service Agreement, NDA, Lease Agreement)",
  "documentText": "Full extracted text of the document up to 8000 chars",
  "clauses": [
    {
      "type": "Clause Type (e.g., Termination, Liability, Confidentiality)",
      "content": "EXACT text from the document for this clause (verbatim, up to 300 chars)",
      "riskLevel": "high/medium/low",
      "explanation": "Specific explanation based on this document's wording"
    }
  ],
  "overallRiskScore": 50
}

Return ONLY valid JSON. No markdown fences. Be specific to THIS actual document.
Extract clauses ONLY from the actual document text.
"""
                    # Build content using the analyzer's API-aware methods
                    if gemini_analyzer._use_v2 and gemini_analyzer.client:
                        from google.genai import types as genai_types

                        pdf_part = genai_types.Part.from_bytes(
                            data=file_bytes, mime_type="application/pdf"
                        )
                        raw = gemini_analyzer.client.models.generate_content(
                            model=gemini_analyzer.model_name,
                            contents=[pdf_part, analysis_prompt],
                        ).text.strip()
                    else:
                        import base64 as _b64

                        pdf_b64 = _b64.b64encode(file_bytes).decode("utf-8")
                        pdf_part = {
                            "inline_data": {
                                "mime_type": "application/pdf",
                                "data": pdf_b64,
                            }
                        }
                        resp = gemini_analyzer.model.generate_content(
                            [pdf_part, analysis_prompt]
                        )
                        raw = resp.text.strip()

                    # Strip markdown code fences if present
                    raw = _re.sub(r"^```(?:json)?\s*", "", raw, flags=_re.MULTILINE)
                    raw = _re.sub(r"\s*```$", "", raw, flags=_re.MULTILINE)
                    parsed = json.loads(raw)
                    gemini_summary = parsed.get("summary", "")
                    gemini_doc_type = parsed.get("documentType", "Legal Document")
                    document_text = parsed.get("documentText", "")
                    gemini_clauses = parsed.get("clauses", [])
                    overall_risk_score = parsed.get("overallRiskScore", 50)
                    use_gemini_for_analysis = True
                    print(f"[Gemini] Got analysis for: {gemini_doc_type}")
                except Exception as ge:
                    print(f"[Gemini] Stage-1 error: {ge}")
                    gemini_summary = None

            # Fallback to OCR if Gemini fails or returns no text
            if not document_text or len(document_text.strip()) < 50:
                yield sse(
                    "stage", {"stage": 1, "message": "Extracting text via OCR..."}
                )
                try:
                    with tempfile.NamedTemporaryFile(
                        delete=False, suffix=get_extension(request.fileName)
                    ) as tmp:
                        tmp.write(file_bytes)
                        tmp_path = tmp.name
                    try:
                        document_text = (
                            ocr_processor.extract_text(tmp_path, request.fileType) or ""
                        )
                    finally:
                        if os.path.exists(tmp_path):
                            os.remove(tmp_path)
                except Exception:
                    document_text = ""

            # If document is still empty or too short, return error
            if len(document_text.strip()) < 20:
                yield sse(
                    "error",
                    {
                        "message": "Unable to extract text from document. Please ensure the document is readable."
                    },
                )
                return

            # If Gemini summary failed, generate from NLP
            if not gemini_summary:
                nlp_quick = nlp_analyzer._analyze_local(document_text)
                gemini_summary = nlp_quick.get("summary", "Unable to generate summary.")
                gemini_doc_type = nlp_quick.get("documentType", "Legal Document")
                overall_risk_score = nlp_quick.get("overallRiskScore", 50)

            # Emit summary immediately so UI shows it right away
            yield sse(
                "summary",
                {
                    "summary": gemini_summary,
                    "documentType": gemini_doc_type,
                    "geminiPowered": bool(gemini_analyzer and gemini_analyzer.model),
                },
            )

            # ─── STAGE 2: Clause Extraction ───────────────────────────────────
            if use_gemini_for_analysis and gemini_clauses:
                # Use Gemini-extracted clauses
                yield sse(
                    "stage",
                    {"stage": 2, "message": "Streaming clauses from AI analysis..."},
                )
                for i, clause in enumerate(gemini_clauses):
                    await asyncio.sleep(0.05)
                    yield sse(
                        "clause",
                        {"index": i, "clause": clause, "total": len(gemini_clauses)},
                    )

                # Finalise with full AI analysis
                full_analysis = {
                    "summary": gemini_summary,
                    "documentType": gemini_doc_type,
                    "clauses": gemini_clauses,
                    "overallRiskScore": overall_risk_score,
                    "geminiPowered": True,
                    "analysisMethod": "Gemini AI Full Analysis",
                }
                yield sse("analysis", full_analysis)
            else:
                # Use local NLP for clause extraction
                yield sse(
                    "stage", {"stage": 2, "message": "Extracting clauses with NLP..."}
                )

                loop = asyncio.get_event_loop()
                nlp_full = await loop.run_in_executor(
                    None, nlp_analyzer._analyze_local, document_text
                )

                clauses = nlp_full.get("clauses", [])
                for i, clause in enumerate(clauses):
                    await asyncio.sleep(0.02)
                    yield sse(
                        "clause", {"index": i, "clause": clause, "total": len(clauses)}
                    )

                # Finalise the full analysis result
                nlp_full["summary"] = gemini_summary
                nlp_full["documentType"] = gemini_doc_type
                nlp_full["geminiPowered"] = bool(
                    gemini_analyzer and gemini_analyzer.model
                )
                nlp_full["analysisMethod"] = "Gemini Summary + NLP Clauses"
                yield sse("analysis", nlp_full)

            yield sse("done", {"message": "Analysis complete!"})

        except Exception as e:
            print(f"[Stream] Error: {e}")
            yield sse("error", {"message": str(e)})

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@app.post("/analyze-file")
async def analyze_uploaded_file(file: UploadFile = File(...)):
    """
    Analyze an uploaded file directly (alternative endpoint).
    Uses Gemini for PDFs, OCR+NLP for images.
    """
    start_time = datetime.now()

    try:
        # Read file content
        content = await file.read()

        # Determine file type
        is_pdf = file.filename.lower().endswith(".pdf")
        file_type = "pdf" if is_pdf else "image"

        # STRATEGY 1: Use Gemini for PDFs
        if is_pdf and gemini_analyzer:
            print(f"[PDF] Using Gemini native PDF processing for: {file.filename}")

            try:
                analysis = gemini_analyzer.analyze_pdf_inline(content, file.filename)

                if "error" not in analysis:
                    processing_time = (datetime.now() - start_time).total_seconds()

                    return {
                        "success": True,
                        "ocrText": "[Gemini Native PDF Processing - No OCR Required]",
                        "analysis": analysis,
                        "processingTime": processing_time,
                    }
            except Exception as e:
                print(f"WARNING: Gemini error: {e}, falling back to OCR+NLP")

        # STRATEGY 2: Use OCR + NLP
        print(f"[OCR] Using OCR + NLP processing for: {file.filename}")

        # Create temporary file
        with tempfile.NamedTemporaryFile(
            delete=False, suffix=os.path.splitext(file.filename)[1]
        ) as tmp_file:
            tmp_file.write(content)
            tmp_path = tmp_file.name

        try:
            # OCR Processing
            ocr_text = ocr_processor.extract_text(tmp_path, file_type)

            if not ocr_text or len(ocr_text.strip()) < 50:
                ocr_text = get_sample_legal_text()

            # NLP Analysis
            analysis = nlp_analyzer.analyze(ocr_text)

            processing_time = (datetime.now() - start_time).total_seconds()

            return {
                "success": True,
                "ocrText": ocr_text,
                "analysis": analysis,
                "processingTime": processing_time,
            }

        finally:
            if os.path.exists(tmp_path):
                os.remove(tmp_path)

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


def get_extension(filename: str) -> str:
    """Get file extension from filename."""
    ext = os.path.splitext(filename)[1].lower()
    return ext if ext else ".png"


def get_sample_legal_text() -> str:
    """Return sample legal text for demo purposes."""
    return """
    SERVICE AGREEMENT

    This Service Agreement ("Agreement") is entered into as of January 1, 2026,
    by and between ABC Legal Services Pvt. Ltd. ("Service Provider") and
    XYZ Corporation ("Client").

    1. SERVICES
    The Service Provider agrees to provide legal consultation services as
    described in Exhibit A attached hereto.

    2. TERM
    This Agreement shall commence on the Effective Date and continue for a
    period of twelve (12) months, unless earlier terminated in accordance
    with Section 7.

    3. COMPENSATION
    Client agrees to pay Service Provider a monthly retainer fee of INR 50,000
    plus applicable taxes. Payment is due within 15 days of invoice date.

    4. CONFIDENTIALITY
    Both parties agree to maintain confidentiality of all proprietary
    information exchanged during the term of this Agreement.

    5. LIABILITY LIMITATION
    Service Provider's liability shall be limited to the fees paid by Client
    in the preceding 12 months. In no event shall either party be liable for
    indirect, incidental, or consequential damages.

    6. NON-COMPETE
    During the term and for 24 months thereafter, Client shall not directly
    hire any employee of Service Provider without prior written consent.

    7. TERMINATION
    Either party may terminate this Agreement with 30 days written notice.
    Early termination by Client shall require payment of 2 months' fees as
    termination penalty.

    8. GOVERNING LAW
    This Agreement shall be governed by the laws of India, and disputes shall
    be resolved through arbitration in New Delhi.

    IN WITNESS WHEREOF, the parties have executed this Agreement as of the
    date first written above.
    """


if __name__ == "__main__":
    uvicorn.run(
        "main:app", host="0.0.0.0", port=int(os.getenv("PORT", 8000)), reload=True
    )


# Chat endpoint for real-time document Q&A
class ChatRequest(BaseModel):
    documentContext: Dict[str, Any]
    message: str
    chatHistory: List[Dict[str, str]] = []


class ChatResponse(BaseModel):
    response: str
    confidence: float = 1.0


@app.post("/chat", response_model=ChatResponse)
async def chat_with_document(request: ChatRequest):
    """
    Real-time chat with document using AI.
    Provides context-aware answers about the document.
    """
    try:
        # Extract context
        document_text = request.documentContext.get("ocrText", "")
        analysis = request.documentContext.get("analysis", {})
        doc_type = request.documentContext.get("documentType", "Legal Document")

        # ── Try Grok first (PRIMARY) ────────────────────────────────────
        if grok_analyzer and grok_analyzer.available:
            try:
                response_text = grok_analyzer.chat(
                    message=request.message,
                    document_context=request.documentContext,
                    chat_history=request.chatHistory,
                )
                return ChatResponse(response=response_text, confidence=0.95)
            except Exception as e:
                print(f"Grok chat error: {e}")

        # ── Try Gemini (FALLBACK) ─────────────────────────────────────────
        context = f"""
You are a legal AI assistant helping users understand their documents.

Document Type: {doc_type}
Document Summary: {analysis.get("summary", "N/A")}
Risk Score: {analysis.get("overallRiskScore", "N/A")}/100

Key Clauses:
{chr(10).join([f"- {c.get('type')}: {c.get('explanation', '')}" for c in analysis.get("clauses", [])[:5]])}

User Question: {request.message}

Provide a clear, helpful answer based on the document analysis. Be conversational and explain legal terms in simple language.
"""

        if gemini_analyzer and gemini_analyzer.model:
            try:
                response_text = gemini_analyzer._generate_content(context)
                return ChatResponse(response=response_text, confidence=0.9)
            except Exception as e:
                print(f"Gemini chat error: {e}")

        # ── Rule-based fallback ───────────────────────────────────────────
        response_text = generate_fallback_chat_response(request.message, analysis)
        return ChatResponse(response=response_text, confidence=0.7)

    except Exception as e:
        print(f"Chat error: {e}")
        return ChatResponse(
            response="I'm having trouble processing your question. Could you rephrase it?",
            confidence=0.5,
        )


def generate_fallback_chat_response(message: str, analysis: Dict) -> str:
    """Generate rule-based chat response."""
    message_lower = message.lower()

    # Risk questions
    if any(word in message_lower for word in ["risk", "dangerous", "safe", "worry"]):
        risk_score = analysis.get("overallRiskScore", 50)
        if risk_score > 70:
            return f"⚠️ This document has a high risk score of {risk_score}/100. I'd recommend having a lawyer review it before signing. The main concerns are: {', '.join([c['type'] for c in analysis.get('clauses', []) if c.get('riskLevel') == 'high'][:3])}."
        elif risk_score > 40:
            return f"This document has a moderate risk score of {risk_score}/100. It contains some clauses you should review carefully, but nothing extremely concerning."
        else:
            return f"This document appears relatively safe with a risk score of {risk_score}/100. However, always read carefully before signing."

    # Clause questions
    if any(word in message_lower for word in ["clause", "section", "term"]):
        clauses = analysis.get("clauses", [])
        if clauses:
            return f"I found {len(clauses)} important clauses:\n\n" + "\n".join(
                [
                    f"• {c['type']}: {c.get('explanation', 'Standard clause')}"
                    for c in clauses[:5]
                ]
            )
        return "I couldn't identify specific clauses in this document."

    # Party questions
    if any(word in message_lower for word in ["who", "party", "parties", "between"]):
        parties = analysis.get("parties", [])
        if parties:
            return f"The parties in this agreement are:\n" + "\n".join(
                [f"• {p['role']}: {p.get('name', 'Not specified')}" for p in parties]
            )
        return "The parties aren't clearly identified in the document."

    # Date questions
    if any(word in message_lower for word in ["when", "date", "expire", "start"]):
        dates = analysis.get("dates", {})
        response = []
        if dates.get("effective"):
            response.append(f"Effective date: {dates['effective']}")
        if dates.get("expiry"):
            response.append(f"Expiry date: {dates['expiry']}")
        if response:
            return "\n".join(response)
        return "No specific dates were identified in the document."

    # Recommendation questions
    if any(
        word in message_lower for word in ["recommend", "advice", "should", "suggest"]
    ):
        recommendations = analysis.get("recommendations", [])
        if recommendations:
            return "Here's my advice:\n\n" + "\n".join(
                [f"{i + 1}. {rec}" for i, rec in enumerate(recommendations[:5])]
            )
        return "I recommend having a legal professional review this document before signing."

    # Summary questions
    if any(
        word in message_lower for word in ["summary", "about", "explain", "what is"]
    ):
        return analysis.get("summary", "This is a legal document that requires review.")

    # Default response
    return f"I can help you understand this {analysis.get('documentType', 'document')}. You can ask me about:\n• Risk level\n• Specific clauses\n• Parties involved\n• Important dates\n• Recommendations\n\nWhat would you like to know?"


# Summarize document endpoint
@app.post("/summarize")
async def summarize_document(request: DocumentAnalysisRequest):
    """
    Quick document summarization without full analysis.
    Useful for getting a quick overview.
    """
    try:
        file_bytes = base64.b64decode(request.file)
        is_pdf = request.fileType == "pdf" or request.fileName.lower().endswith(".pdf")

        # Use Gemini for quick summary if available
        if is_pdf and gemini_analyzer:
            try:
                prompt = """
Provide a brief 2-3 sentence summary of this legal document.
Include:
1. Document type
2. Main purpose
3. Key point to be aware of

Keep it simple and clear.
"""
                # Use the analyzer's API-aware method
                if gemini_analyzer._use_v2 and gemini_analyzer.client:
                    from google.genai import types as genai_types

                    pdf_part = genai_types.Part.from_bytes(
                        data=file_bytes, mime_type="application/pdf"
                    )
                    response_text = gemini_analyzer.client.models.generate_content(
                        model=gemini_analyzer.model_name, contents=[pdf_part, prompt]
                    ).text
                else:
                    import base64 as _b64

                    pdf_b64 = _b64.b64encode(file_bytes).decode("utf-8")
                    pdf_part = {
                        "inline_data": {"mime_type": "application/pdf", "data": pdf_b64}
                    }
                    response = gemini_analyzer.model.generate_content(
                        [pdf_part, prompt]
                    )
                    response_text = response.text

                return {
                    "success": True,
                    "summary": response_text,
                    "method": "Gemini Quick Summary",
                }
            except Exception as e:
                print(f"Gemini summary error: {e}")

        # Fallback
        return {
            "success": True,
            "summary": "This appears to be a legal document. Upload it for full analysis to get detailed insights.",
            "method": "Fallback",
        }

    except Exception as e:
        return {"success": False, "error": str(e)}


try:
    from llamaindex_agent import LlamaIndexAgent, get_llamaindex_agent

    LLAMAINDEX_AVAILABLE = True
except ImportError:
    LLAMAINDEX_AVAILABLE = False
    print("WARNING: LlamaIndex Agent not available")


class ChatRequest(BaseModel):
    message: str
    events: list = []


@app.post("/llamaindex/upload-and-analyze")
async def llamaindex_upload_analyze(file: UploadFile = File(...)):
    """
    Upload a file to LlamaCloud and run the process-file workflow.
    Returns immediately with handler_id for streaming results.
    """
    if not LLAMAINDEX_AVAILABLE:
        raise HTTPException(status_code=500, detail="LlamaIndex Agent not available")

    try:
        with tempfile.NamedTemporaryFile(
            delete=False, suffix=os.path.splitext(file.filename or ".pdf")[1]
        ) as tmp:
            content = await file.read()
            tmp.write(content)
            tmp_path = tmp.name

        try:
            agent = get_llamaindex_agent()

            file_id = await agent.upload_file(tmp_path)
            handler_id = await agent.run_workflow(file_id)

            return {
                "success": True,
                "file_id": file_id,
                "handler_id": handler_id,
                "message": "Workflow started. Use /llamaindex/events/{handler_id} to stream events.",
            }
        finally:
            if os.path.exists(tmp_path):
                os.remove(tmp_path)

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/llamaindex/events/{handler_id}")
async def stream_llamaindex_events(handler_id: str):
    """
    Stream events from a running LlamaIndex workflow.
    Uses Server-Sent Events (SSE) for real-time updates.
    """
    if not LLAMAINDEX_AVAILABLE:
        raise HTTPException(status_code=500, detail="LlamaIndex Agent not available")

    async def event_generator():
        agent = get_llamaindex_agent()
        try:
            async for event in agent.stream_workflow_events(handler_id):
                yield f"data: {json.dumps(event)}\n\n"
        finally:
            await agent.close()

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
        },
    )


@app.get("/llamaindex/result/{handler_id}")
async def get_llamaindex_result(handler_id: str):
    """
    Get the final result of a completed workflow
    """
    if not LLAMAINDEX_AVAILABLE:
        raise HTTPException(status_code=500, detail="LlamaIndex Agent not available")

    try:
        agent = get_llamaindex_agent()
        result = await agent.get_workflow_result(handler_id)
        return {"success": True, "result": result}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/llamaindex/chat/{handler_id}")
async def llamaindex_chat(handler_id: str, request: ChatRequest):
    """
    Send a chat message to the running workflow agent
    """
    if not LLAMAINDEX_AVAILABLE:
        raise HTTPException(status_code=500, detail="LlamaIndex Agent not available")

    try:
        agent = get_llamaindex_agent()

        return {
            "success": True,
            "response": "Chat functionality depends on workflow design. Check workflow events for message types.",
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
