from typing import Optional, List, Dict, Union
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, root_validator
from dotenv import load_dotenv
from agent.workflow import build_workflow
from langchain_core.messages import HumanMessage, AIMessage
import hashlib
import getpass
import platform
from agent.tools.vectors import EmbeddingsManager
import logging
import traceback
from PyPDF2 import PdfReader
import os
import tempfile
import datetime
import json
from PIL import Image

load_dotenv()

app = FastAPI(title="Advanced Agent API")

# Mount uploads directory to serve static files
os.makedirs("uploads/plants", exist_ok=True)
os.makedirs("uploads/documents", exist_ok=True)
app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")

# Document metadata file path
DOCUMENTS_METADATA_FILE = "uploads/documents/metadata.json"

# Allow Vite dev server
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Response-Text", "X-Tools-Used"],
)

# Initialize logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Initialize the workflow
workflow_app = build_workflow()

# -------------------------
# Models
# -------------------------
class ChatMessage(BaseModel):
    role: str  # "user" or "assistant"
    content: str

class ChatRequest(BaseModel):
    message: Optional[str] = None
    messages: Optional[List[str]] = None
    history: Optional[List[ChatMessage]] = None  # structured chat history

    @root_validator(pre=True)
    def ensure_message(cls, values):
        """Make sure we always have some content to process."""
        msg = values.get("message")
        msgs = values.get("messages")
        if not msg and not msgs:
            raise ValueError("Either 'message' or 'messages' must be provided.")
        return values

    def combined_message(self) -> str:
        """Return a single markdown string combining message(s)."""
        if self.message:
            return self.message
        elif self.messages:
            return "\n\n".join(self.messages)
        return ""


class ChatResponse(BaseModel):
    role: str = "assistant"
    content: str  # markdown


class UploadResponse(BaseModel):
    status: str
    detail: str
    document_path: Optional[str] = None


# -------------------------
# Helpers
# -------------------------
def get_user_id() -> str:
    """Generate a consistent user ID based on system information."""
    username = getpass.getuser()
    machine_name = platform.node()
    user_info = f"{username}@{machine_name}"
    user_hash = hashlib.md5(user_info.encode()).hexdigest()[:8]
    return f"user_{user_hash}"


@app.get("/health")
def health():
    return {"status": "ok"}


# -------------------------
# Regular Chat Endpoint
# -------------------------
@app.post("/api/chat", response_model=ChatResponse)
async def chat(req: ChatRequest):
    try:
        config = {
            "configurable": {
                "thread_id": f"{get_user_id()}_api_session",
                "user_id": get_user_id(),
            }
        }

        # Always combine paragraphs or single message into one string
        combined_text = req.combined_message()

        # Build full conversation history
        messages = []
        if req.history:
            for h in req.history:
                if h.role == "user":
                    messages.append(HumanMessage(content=h.content))
                elif h.role == "assistant":
                    messages.append(AIMessage(content=h.content))
        messages.append(HumanMessage(content=combined_text))

        input_state = {"messages": messages}

        response_content = ""
        for step in workflow_app.stream(input_state, config, stream_mode="values"):
            message = step["messages"][-1]
            if hasattr(message, "content"):
                response_content = message.content

        if not response_content:
            response_content = (
                "I apologize, but I couldn't generate a response. "
                "Please try rephrasing your question."
            )

        # OPTIONAL: Store chat interaction in vector database (disabled for performance)
        # Uncomment this section if you want to store chat history in Qdrant
        # Note: This adds latency to each request due to embedding generation

        # try:
        #     manager = EmbeddingsManager()
        #     timestamp = datetime.datetime.now().isoformat()
        #
        #     chat_chunk = (
        #         f"User Question: {combined_text}\n\nAssistant Response: {response_content}"
        #     )
        #     metadata = {
        #         "source": "chat_interaction",
        #         "user_id": get_user_id(),
        #         "timestamp": timestamp,
        #         "thread_id": config["configurable"]["thread_id"],
        #         "question": combined_text[:200],
        #         "type": "regular_chat",
        #     }
        #
        #     manager.add_text_chunks([chat_chunk], [metadata])
        #     logger.info(
        #         f"Stored chat interaction in vector database for user {get_user_id()}"
        #     )
        #
        # except Exception as e:
        #     logger.error(
        #         f"Failed to store chat in vector database: {e}\n{traceback.format_exc()}"
        #     )

        return ChatResponse(content=response_content)

    except ImportError as e:
        return ChatResponse(content=f"**Configuration Error:** {e}")
    except Exception as e:
        return ChatResponse(content=f"**Error:** {e}")


# -------------------------
# Excel Upload Endpoint
# -------------------------
@app.post("/api/upload_xlsx", response_model=UploadResponse)
async def upload_xlsx(file: UploadFile = File(...)):
    if not file.filename.lower().endswith((".xlsx", ".xls")):
        raise HTTPException(status_code=400, detail="Only Excel files (.xlsx, .xls) are accepted.")

    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=os.path.splitext(file.filename)[1]) as tmp:
            tmp_path = tmp.name
            contents = await file.read()
            tmp.write(contents)
    except Exception as e:
        logger.error("Failed to save upload: %s\n%s", e, traceback.format_exc())
        raise HTTPException(status_code=500, detail=f"Failed to save upload: {e}")

    missing_env = []
    for var in ("QDRANT_URL", "QDRANT_API_KEY", "OPENAI_API_KEY"):
        if not os.environ.get(var):
            missing_env.append(var)

    if missing_env:
        try:
            os.remove(tmp_path)
        except Exception:
            pass
        detail = (
            f"Missing required environment variables for embeddings: {', '.join(missing_env)}"
        )
        logger.error(detail)
        raise HTTPException(status_code=500, detail=detail)

    # Save permanent copy of the Excel file
    timestamp = datetime.datetime.now().strftime('%Y%m%d_%H%M%S')
    safe_filename = os.path.basename(file.filename)
    file_extension = os.path.splitext(safe_filename)[1]
    permanent_filename = f"{os.path.splitext(safe_filename)[0]}_{timestamp}{file_extension}"
    permanent_path = os.path.join("uploads", "documents", permanent_filename)

    try:
        import shutil
        shutil.copy2(tmp_path, permanent_path)
        logger.info(f"Saved permanent copy to {permanent_path}")
    except Exception as e:
        logger.error("Failed to save permanent copy: %s", e)
        permanent_path = None

    try:
        manager = EmbeddingsManager()
        result = manager.create_embeddings_from_excel(tmp_path)
    except Exception as e:
        logger.error("Embeddings creation failed: %s\n%s", e, traceback.format_exc())
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        try:
            os.remove(tmp_path)
        except Exception:
            pass

    # Save document metadata
    if permanent_path:
        try:
            # Load existing metadata
            if os.path.exists(DOCUMENTS_METADATA_FILE):
                with open(DOCUMENTS_METADATA_FILE, 'r', encoding='utf-8') as f:
                    content = f.read().strip()
                    documents = json.loads(content) if content else []
            else:
                documents = []

            # Create new document entry
            doc_entry = {
                "id": len(documents) + 1,
                "filename": safe_filename,
                "stored_filename": permanent_filename,
                "path": f"/uploads/documents/{permanent_filename}",
                "upload_date": datetime.datetime.now().isoformat(),
                "user_id": get_user_id(),
                "size": os.path.getsize(permanent_path),
                "type": "excel"
            }

            documents.append(doc_entry)

            # Save metadata
            with open(DOCUMENTS_METADATA_FILE, 'w', encoding='utf-8') as f:
                json.dump(documents, f, indent=2, ensure_ascii=False)

            logger.info(f"Saved document metadata for {safe_filename}")
        except Exception as e:
            logger.error(f"Failed to save document metadata: {e}")

    return {"status": "success", "detail": result, "document_path": f"/uploads/documents/{permanent_filename}" if permanent_path else None}


# -------------------------
# PDF Upload Endpoint
# -------------------------
@app.post("/api/upload_pdf", response_model=UploadResponse)
async def upload_pdf(file: UploadFile = File(...)):
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are accepted.")

    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=".pdf") as tmp:
            tmp_path = tmp.name
            contents = await file.read()
            tmp.write(contents)
    except Exception as e:
        logger.error("Failed to save upload: %s\n%s", e, traceback.format_exc())
        raise HTTPException(status_code=500, detail=f"Failed to save upload: {e}")

    def validate_pdf(path: str):
        try:
            reader = PdfReader(path)
            if getattr(reader, "is_encrypted", False):
                try:
                    reader.decrypt("")
                except Exception:
                    raise HTTPException(
                        status_code=400, detail="Failed to extract text from PDF: {e}"
                    )

            if len(reader.pages) == 0:
                raise HTTPException(
                    status_code=400, detail="Uploaded PDF has no pages."
                )

            try:
                _ = reader.pages[0].extract_text() or ""
            except Exception as e:
                raise HTTPException(
                    status_code=400, detail=f"Failed to extract text from PDF: {e}"
                )

        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(status_code=400, detail=f"Invalid PDF file: {e}")

    try:
        validate_pdf(tmp_path)
    except HTTPException:
        try:
            os.remove(tmp_path)
        except Exception:
            pass
        raise

    missing_env = []
    for var in ("QDRANT_URL", "QDRANT_API_KEY", "OPENAI_API_KEY"):
        if not os.environ.get(var):
            missing_env.append(var)

    if missing_env:
        try:
            os.remove(tmp_path)
        except Exception:
            pass
        detail = (
            f"Missing required environment variables for embeddings: {', '.join(missing_env)}"
        )
        logger.error(detail)
        raise HTTPException(status_code=500, detail=detail)

    # Save permanent copy of the PDF
    timestamp = datetime.datetime.now().strftime('%Y%m%d_%H%M%S')
    safe_filename = os.path.basename(file.filename)
    permanent_filename = f"{os.path.splitext(safe_filename)[0]}_{timestamp}.pdf"
    permanent_path = os.path.join("uploads", "documents", permanent_filename)

    try:
        import shutil
        shutil.copy2(tmp_path, permanent_path)
        logger.info(f"Saved permanent copy to {permanent_path}")
    except Exception as e:
        logger.error("Failed to save permanent copy: %s", e)
        permanent_path = None

    try:
        manager = EmbeddingsManager()
        result = manager.create_embeddings(tmp_path)
    except Exception as e:
        logger.error("Embeddings creation failed: %s\n%s", e, traceback.format_exc())
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        try:
            os.remove(tmp_path)
        except Exception:
            pass

    # Save document metadata
    if permanent_path:
        try:
            # Load existing metadata
            if os.path.exists(DOCUMENTS_METADATA_FILE):
                with open(DOCUMENTS_METADATA_FILE, 'r', encoding='utf-8') as f:
                    content = f.read().strip()
                    documents = json.loads(content) if content else []
            else:
                documents = []

            # Create new document entry
            doc_entry = {
                "id": len(documents) + 1,
                "filename": safe_filename,
                "stored_filename": permanent_filename,
                "path": f"/uploads/documents/{permanent_filename}",
                "upload_date": datetime.datetime.now().isoformat(),
                "user_id": get_user_id(),
                "size": os.path.getsize(permanent_path),
                "type": "pdf"
            }

            documents.append(doc_entry)

            # Save metadata
            with open(DOCUMENTS_METADATA_FILE, 'w', encoding='utf-8') as f:
                json.dump(documents, f, indent=2, ensure_ascii=False)

            logger.info(f"Saved document metadata for {safe_filename}")
        except Exception as e:
            logger.error(f"Failed to save document metadata: {e}")

    return {"status": "success", "detail": result, "document_path": f"/uploads/documents/{permanent_filename}" if permanent_path else None}


# -------------------------
# Get Documents Endpoint
# -------------------------
@app.get("/api/documents")
def get_documents():
    """Retrieve list of uploaded PDF documents."""
    try:
        if not os.path.exists(DOCUMENTS_METADATA_FILE):
            return {"documents": [], "count": 0}

        with open(DOCUMENTS_METADATA_FILE, 'r', encoding='utf-8') as f:
            content = f.read().strip()
            documents = json.loads(content) if content else []

        # Sort by upload date (newest first)
        documents.sort(key=lambda x: x.get('upload_date', ''), reverse=True)

        return {"documents": documents, "count": len(documents)}
    except Exception as e:
        logger.error(f"Failed to retrieve documents: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to retrieve documents: {e}")


# -------------------------
# Delete Document Endpoint
# -------------------------
@app.delete("/api/documents/{document_id}")
def delete_document(document_id: int):
    """Delete a document by ID."""
    try:
        if not os.path.exists(DOCUMENTS_METADATA_FILE):
            raise HTTPException(status_code=404, detail="No documents found")

        # Load existing documents
        with open(DOCUMENTS_METADATA_FILE, 'r', encoding='utf-8') as f:
            content = f.read().strip()
            documents = json.loads(content) if content else []

        # Find document to delete
        document_to_delete = None
        for doc in documents:
            if doc.get("id") == document_id:
                document_to_delete = doc
                break

        if not document_to_delete:
            raise HTTPException(status_code=404, detail=f"Document with ID {document_id} not found")

        # Delete the physical file
        stored_filename = document_to_delete.get("stored_filename")
        if stored_filename:
            file_path = os.path.join("uploads", "documents", stored_filename)
            if os.path.exists(file_path):
                os.remove(file_path)
                logger.info(f"Deleted file: {file_path}")

        # Remove from metadata
        documents = [doc for doc in documents if doc.get("id") != document_id]

        # Save updated metadata
        with open(DOCUMENTS_METADATA_FILE, 'w', encoding='utf-8') as f:
            json.dump(documents, f, indent=2, ensure_ascii=False)

        logger.info(f"Deleted document with ID {document_id}")
        return {"status": "success", "message": f"Document deleted successfully"}

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to delete document: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to delete document: {e}")


# -------------------------
# Admin Chat Endpoint
# -------------------------
@app.post("/api/admin/chat", response_model=ChatResponse)
def admin_chat(req: ChatRequest):
    try:
        config = {
            "configurable": {
                "thread_id": f"{get_user_id()}_api_session",
                "user_id": get_user_id(),
            }
        }

        combined_text = req.combined_message()

        messages = []
        if req.history:
            for h in req.history:
                if h.role == "user":
                    messages.append(HumanMessage(content=h.content))
                elif h.role == "assistant":
                    messages.append(AIMessage(content=h.content))
        messages.append(HumanMessage(content=combined_text))

        input_state = {"messages": messages}

        response_content = ""
        for step in workflow_app.stream(input_state, config, stream_mode="values"):
            message = step["messages"][-1]
            if hasattr(message, "content"):
                response_content = message.content

        if not response_content:
            response_content = (
                "I apologize, but I couldn't generate a response. "
                "Please try rephrasing your question."
            )

        try:
            manager = EmbeddingsManager()
            timestamp = datetime.datetime.now().isoformat()

            chat_chunk = (
                f"Admin Question: {combined_text}\n\nAssistant Response: {response_content}"
            )
            metadata = {
                "source": "admin_chat_interaction",
                "user_id": get_user_id(),
                "timestamp": timestamp,
                "thread_id": config["configurable"]["thread_id"],
                "question": combined_text[:200],
                "type": "admin_chat",
            }

            manager.add_text_chunks([chat_chunk], [metadata])
            logger.info(
                f"Stored admin chat interaction in vector database for user {get_user_id()}"
            )

        except Exception as e:
            logger.error(
                f"Failed to store admin chat in vector database: {e}\n{traceback.format_exc()}"
            )

        return ChatResponse(content=response_content)

    except ImportError as e:
        return ChatResponse(content=f"**Configuration Error:** {e}")
    except Exception as e:
        return ChatResponse(content=f"**Error:** {e}")


# -------------------------
# Image Upload Endpoint (saves to plants.json)
# -------------------------
@app.post("/api/upload_img")
async def upload_image(file: UploadFile = File(...), description: str = ""):
    """Upload plant image, save it to uploads/plants, and analyze using OpenAI Vision API."""
    # Validate file extension
    allowed_extensions = (".png", ".jpg", ".jpeg")
    if not file.filename.lower().endswith(allowed_extensions):
        raise HTTPException(status_code=400, detail="Only PNG, JPG, and JPEG images are accepted.")

    # Save uploaded file to a temporary file first
    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=os.path.splitext(file.filename)[1]) as tmp:
            tmp_path = tmp.name
            contents = await file.read()
            tmp.write(contents)
    except Exception as e:
        logger.error("Failed to save image upload: %s\n%s", e, traceback.format_exc())
        raise HTTPException(status_code=500, detail=f"Failed to save upload: {e}")

    # Validate it's a real image
    def validate_image(path: str):
        try:
            with Image.open(path) as img:
                img.verify()
        except Exception as e:
            raise HTTPException(status_code=400, detail=f"Invalid image file: {e}")

    try:
        validate_image(tmp_path)
    except HTTPException:
        try:
            os.remove(tmp_path)
        except Exception:
            pass
        raise

    # Prepare plants.json path and uploads directory
    plants_json_path = os.path.join("agent", "tools", "plants.json")
    uploads_dir = os.path.join("uploads", "plants")
    os.makedirs(uploads_dir, exist_ok=True)

    try:
        # Load existing plants data
        if os.path.exists(plants_json_path):
            with open(plants_json_path, 'r', encoding='utf-8') as f:
                content = f.read().strip()
                plants_data = json.loads(content) if content else []
        else:
            plants_data = []

        # Generate new ID
        new_id = max([plant.get("id", 0) for plant in plants_data], default=0) + 1

        # Build final filename and move to uploads
        file_extension = os.path.splitext(file.filename)[1]
        new_filename = f"plant_{new_id}_{datetime.datetime.now().strftime('%Y%m%d_%H%M%S')}{file_extension}"
        final_image_path = os.path.join(uploads_dir, new_filename)

        import shutil
        shutil.move(tmp_path, final_image_path)

        # Create plant record
        new_plant = {
            "id": new_id,
            "name": file.filename,
            "description": description or "No description provided",
            "image_path": final_image_path,
            "upload_date": datetime.datetime.now().isoformat(),
            "user_id": get_user_id()
        }

        # Analyze with OpenAI Vision API
        try:
            from agent.tools.plant_disease import analyze_plant_image_direct

            # Append "with this image" to user's question
            question = f"{description} with this image"

            analysis = analyze_plant_image_direct(final_image_path, question)
            
            new_plant["analysis_response"] = analysis
            logger.info(f"OpenAI Vision analysis completed for plant {new_id}")
        except Exception as e:
            logger.warning(f"OpenAI Vision analysis failed for plant {new_id}: {e}\n{traceback.format_exc()}")
            new_plant["analysis_response"] = {"error": str(e)}

        # Create embeddings for the image description and analysis
        try:
            manager = EmbeddingsManager()
            metadata = {
                "source": "plant_image",
                "plant_id": new_id,
                "image_path": final_image_path,
                "timestamp": new_plant["upload_date"],
                "type": "plant_image"
            }
            
            # Include analysis in embedding
            analysis_text = analysis.get("analysis", "") if isinstance(analysis, dict) else ""
            chunk_text = f"Plant: {file.filename}\nDescription: {description}\nAnalysis: {analysis_text}"
            
            manager.add_text_chunks([chunk_text], [metadata])
            logger.info(f"Created embeddings for plant ID {new_id}")
        except Exception as e:
            logger.warning(f"Failed to create embeddings: {e}")

        # Append and save plants.json
        plants_data.append(new_plant)
        with open(plants_json_path, 'w', encoding='utf-8') as f:
            json.dump(plants_data, f, indent=2, ensure_ascii=False)

        logger.info(f"Saved plant image with ID {new_id} to {final_image_path}")

        # Get the analysis text for response
        response_content = analysis.get("analysis", "Analysis completed") if isinstance(analysis, dict) else "Analysis completed"

        # Return relative path for frontend access
        relative_image_path = f"/uploads/plants/{new_filename}"

        return {
            "status": "success",
            "plant_id": new_id,
            "image_path": relative_image_path,
            "analysis_response": new_plant.get("analysis_response", {}),
            "analysis_text": response_content,
            "message": "Plant image uploaded and analyzed successfully"
        }

    except Exception as e:
        logger.error("Failed to save plant data: %s\n%s", e, traceback.format_exc())
        # Clean up temp if still present
        try:
            if os.path.exists(tmp_path):
                os.remove(tmp_path)
        except Exception:
            pass
        raise HTTPException(status_code=500, detail=f"Failed to save plant data: {e}")


# -------------------------
# Plant Analysis Endpoint (direct analysis without saving)
# -------------------------
@app.post("/api/analyze_plant", response_model=ChatResponse)
async def analyze_plant(file: UploadFile = File(...), question: str = ""):
    """Analyze plant image for diseases using OpenAI Vision API without saving to database."""
    allowed_extensions = (".png", ".jpg", ".jpeg")
    if not file.filename.lower().endswith(allowed_extensions):
        raise HTTPException(status_code=400, detail="Only PNG, JPG, and JPEG images are accepted.")

    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=os.path.splitext(file.filename)[1]) as tmp:
            tmp_path = tmp.name
            contents = await file.read()
            tmp.write(contents)
    except Exception as e:
        logger.error("Failed to save image upload: %s\n%s", e, traceback.format_exc())
        raise HTTPException(status_code=500, detail=f"Failed to save upload: {e}")

    try:
        # Call OpenAI Vision analyzer
        from agent.tools.plant_disease import analyze_plant_image_direct

        # Use user's question directly (no fallback)
        analysis = analyze_plant_image_direct(tmp_path, question)
        
        # Get the analysis text
        response_content = analysis.get("analysis", "Unable to analyze the image.") if isinstance(analysis, dict) else "Unable to analyze the image."
        
        logger.info(f"OpenAI Vision analysis completed successfully")
        
        return ChatResponse(content=response_content)
        
    except Exception as e:
        logger.error("Plant analysis failed: %s\n%s", e, traceback.format_exc())
        raise HTTPException(status_code=500, detail=f"Analysis failed: {e}")
    finally:
        try:
            os.remove(tmp_path)
        except Exception:
            pass

def format_plant_analysis(analysis: dict, user_question: str = "") -> str:
    """Format Plant.ID API response into comprehensive readable markdown."""
    if not analysis or not isinstance(analysis, dict):
        return "Unable to analyze the plant image. Please try with a clearer image showing the affected areas."
    
    response_parts = []
    
    # Header
    response_parts.append("# 🌿 Plant Analysis Report\n")
    
    # If there's a summary, use it
    if "_summary" in analysis:
        response_parts.append(analysis["_summary"])
        response_parts.append("\n---\n")
    
    # Health Assessment
    if "health_assessment" in analysis:
        health = analysis["health_assessment"]
        is_healthy = health.get("is_healthy", False)
        is_healthy_prob = health.get("is_healthy_probability", 0) * 100
        
        response_parts.append("## 🏥 Health Assessment\n")
        
        if is_healthy:
            response_parts.append(f"✅ **Status:** Plant appears healthy")
            response_parts.append(f"**Confidence:** {is_healthy_prob:.1f}%\n")
        else:
            response_parts.append(f"⚠️ **Status:** Health issues detected")
            response_parts.append(f"**Confidence:** {100-is_healthy_prob:.1f}%\n")
        
        # Diseases
        if "diseases" in health and health["diseases"]:
            response_parts.append("### 🦠 Detected Diseases\n")
            
            for idx, disease in enumerate(health["diseases"][:5], 1):
                name = disease.get("name", "Unknown Disease")
                probability = disease.get("probability", 0) * 100
                
                response_parts.append(f"**{idx}. {name}** ({probability:.1f}% confidence)")
                
                # Description
                description = disease.get("description", "")
                if description:
                    response_parts.append(f"   *{description}*")
                
                # Treatment
                treatment = disease.get("treatment", {})
                if treatment:
                    biological = treatment.get("biological", [])
                    chemical = treatment.get("chemical", [])
                    prevention = treatment.get("prevention", [])
                    
                    if biological:
                        response_parts.append(f"   **Biological Treatment:** {', '.join(biological[:3])}")
                    if chemical:
                        response_parts.append(f"   **Chemical Treatment:** {', '.join(chemical[:3])}")
                    if prevention:
                        response_parts.append(f"   **Prevention:** {', '.join(prevention[:3])}")
                
                response_parts.append("")  # Blank line
    
    # Plant Identification
    if "suggestions" in analysis and analysis["suggestions"]:
        response_parts.append("## 🌱 Plant Identification\n")
        
        for idx, suggestion in enumerate(analysis["suggestions"][:3], 1):
            plant_name = suggestion.get("plant_name", "Unknown")
            probability = suggestion.get("probability", 0) * 100
            
            response_parts.append(f"**{idx}. {plant_name}** ({probability:.1f}% match)")
            
            # Plant details
            plant_details = suggestion.get("plant_details", {})
            if plant_details:
                common_names = plant_details.get("common_names", [])
                if common_names:
                    response_parts.append(f"   *Also known as:* {', '.join(common_names[:5])}")
                
                taxonomy = plant_details.get("taxonomy", {})
                if taxonomy:
                    family = taxonomy.get("family")
                    genus = taxonomy.get("genus")
                    if family or genus:
                        tax_info = []
                        if family:
                            tax_info.append(f"Family: {family}")
                        if genus:
                            tax_info.append(f"Genus: {genus}")
                        response_parts.append(f"   *{', '.join(tax_info)}*")
                
                watering = plant_details.get("watering", {})
                if watering:
                    water_info = watering.get("min") or watering.get("max")
                    if water_info:
                        response_parts.append(f"   💧 *Watering:* {water_info}")
            
            response_parts.append("")  # Blank line
    
    # Additional recommendations
    response_parts.append("---")
    response_parts.append("\n## 💡 Recommendations\n")
    response_parts.append("- Ensure proper watering schedule")
    response_parts.append("- Check for adequate sunlight exposure")
    response_parts.append("- Monitor for pest activity regularly")
    response_parts.append("- Consider soil quality and drainage")
    
    if user_question:
        response_parts.append(f"\n*Analysis based on: {user_question}*")
    
    return "\n".join(response_parts)


# -------------------------
# Speech to Text Endpoint
# -------------------------
@app.post("/api/speech-to-text")
async def speech_to_text(audio: UploadFile = File(...)):
    """Convert speech audio to text using OpenAI Whisper API."""
    try:
        logger.info(f"Received audio file: {audio.filename}, content_type: {audio.content_type}")

        # Check if OpenAI API key is configured
        if not os.environ.get("OPENAI_API_KEY"):
            logger.error("OPENAI_API_KEY not found in environment variables")
            raise HTTPException(
                status_code=500,
                detail="OpenAI API key is not configured. Please set OPENAI_API_KEY in your .env file."
            )

        # Validate file
        allowed_extensions = (".webm", ".mp3", ".wav", ".m4a", ".ogg")
        if not audio.filename.lower().endswith(allowed_extensions):
            raise HTTPException(
                status_code=400,
                detail=f"Only audio files are accepted: {', '.join(allowed_extensions)}"
            )

        # Save to temporary file
        with tempfile.NamedTemporaryFile(delete=False, suffix=os.path.splitext(audio.filename)[1]) as tmp:
            tmp_path = tmp.name
            contents = await audio.read()
            tmp.write(contents)

        logger.info(f"Audio file saved to: {tmp_path}, size: {len(contents)} bytes")

        # Check if file has content
        if len(contents) < 100:
            raise HTTPException(
                status_code=400,
                detail="Audio file is too small. Please record at least 1 second of audio."
            )

        try:
            # Use OpenAI Whisper API
            from openai import OpenAI
            client = OpenAI(api_key=os.environ.get("OPENAI_API_KEY"))

            logger.info("Sending audio to OpenAI Whisper API...")

            with open(tmp_path, "rb") as audio_file:
                transcript = client.audio.transcriptions.create(
                    model="whisper-1",
                    file=audio_file,
                    language="en"  # Change as needed or remove for auto-detection
                )

            text = transcript.text
            logger.info(f"Speech-to-text conversion successful: {len(text)} characters - Text: '{text[:100]}...'")

            return {"text": text, "status": "success"}

        finally:
            # Clean up temp file
            try:
                os.remove(tmp_path)
                logger.info(f"Cleaned up temp file: {tmp_path}")
            except Exception as cleanup_error:
                logger.warning(f"Failed to cleanup temp file: {cleanup_error}")

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Speech-to-text conversion failed: {e}\n{traceback.format_exc()}")
        raise HTTPException(status_code=500, detail=f"Failed to convert speech to text: {str(e)}")


# -------------------------
# Text to Speech Endpoint
# -------------------------
@app.post("/api/text-to-speech")
async def text_to_speech(request: dict):
    """Convert text to speech using OpenAI TTS API."""
    try:
        text = request.get("text", "")

        if not text:
            raise HTTPException(status_code=400, detail="Text is required")

        logger.info(f"Converting text to speech: '{text[:100]}...'")

        # Check if OpenAI API key is configured
        if not os.environ.get("OPENAI_API_KEY"):
            logger.error("OPENAI_API_KEY not found in environment variables")
            raise HTTPException(
                status_code=500,
                detail="OpenAI API key is not configured. Please set OPENAI_API_KEY in your .env file."
            )

        try:
            from openai import OpenAI
            from fastapi.responses import StreamingResponse
            import io

            client = OpenAI(api_key=os.environ.get("OPENAI_API_KEY"))

            logger.info("Sending text to OpenAI TTS API...")

            # Generate speech using OpenAI TTS
            response = client.audio.speech.create(
                model="tts-1",  # or "tts-1-hd" for higher quality
                voice="alloy",  # Options: alloy, echo, fable, onyx, nova, shimmer
                input=text,
                speed=1.0
            )

            # Convert response to bytes
            audio_data = io.BytesIO()
            for chunk in response.iter_bytes():
                audio_data.write(chunk)
            audio_data.seek(0)

            logger.info(f"Text-to-speech conversion successful, audio size: {audio_data.getbuffer().nbytes} bytes")

            return StreamingResponse(
                audio_data,
                media_type="audio/mpeg",
                headers={
                    "Content-Disposition": "attachment; filename=speech.mp3"
                }
            )

        except Exception as e:
            logger.error(f"OpenAI TTS failed: {e}\n{traceback.format_exc()}")
            raise HTTPException(status_code=500, detail=f"TTS conversion failed: {str(e)}")

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Text-to-speech conversion failed: {e}\n{traceback.format_exc()}")
        raise HTTPException(status_code=500, detail=f"Failed to convert text to speech: {str(e)}")


# -------------------------
# Voice Chat Endpoint (Combined Chat + TTS for faster response)
# -------------------------
@app.post("/api/voice-chat")
async def voice_chat(req: ChatRequest):
    """
    Combined endpoint that gets chat response and converts to speech in one call.

    This endpoint uses the SAME workflow as /api/chat, meaning it has full access to:
    - RAG tool (agricultural knowledge base)
    - Weather tool (OpenWeatherMap)
    - Wikipedia tool
    - Plant disease analysis (image analysis)
    - Search tool (DuckDuckGo)
    - Casual chat tool
    - Document count tool
    - Agro tool

    The voice agent has COMPLETE access to all tools and the knowledge base.
    """
    try:
        # Use a voice-specific thread ID to maintain separate conversation context
        config = {
            "configurable": {
                "thread_id": f"{get_user_id()}_voice_session",
                "user_id": get_user_id(),
            }
        }

        # Always combine paragraphs or single message into one string
        combined_text = req.combined_message()

        logger.info(f"Voice chat request: '{combined_text[:100]}...'")

        # Build full conversation history
        messages = []
        if req.history:
            for h in req.history:
                if h.role == "user":
                    messages.append(HumanMessage(content=h.content))
                elif h.role == "assistant":
                    messages.append(AIMessage(content=h.content))
        # Prepend voice instruction so LLM gives a short spoken answer (reduces latency)
        voice_prompt = f"[Voice reply — be concise, spoken-language style, 1-3 sentences max] {combined_text}"
        messages.append(HumanMessage(content=voice_prompt))

        input_state = {"messages": messages}

        # Use the workflow_app which has ALL tools bound to it
        # This is the SAME workflow used by /api/chat endpoint
        response_content = ""
        tool_calls_made = []

        for step in workflow_app.stream(input_state, config, stream_mode="values"):
            message = step["messages"][-1]
            if hasattr(message, "content"):
                response_content = message.content
            # Track tool calls for logging
            if hasattr(message, "tool_calls") and message.tool_calls:
                for tool_call in message.tool_calls:
                    tool_calls_made.append(tool_call.get("name", "unknown"))

        if tool_calls_made:
            logger.info(f"Voice chat used tools: {', '.join(tool_calls_made)}")

        if not response_content:
            response_content = (
                "I apologize, but I couldn't generate a response. "
                "Please try rephrasing your question."
            )

        logger.info(f"Voice chat response ready ({len(response_content)} chars)")

        # Immediately convert to speech
        if not os.environ.get("OPENAI_API_KEY"):
            raise HTTPException(
                status_code=500,
                detail="OpenAI API key is not configured."
            )

        from openai import OpenAI
        from fastapi.responses import StreamingResponse
        import io

        client = OpenAI(api_key=os.environ.get("OPENAI_API_KEY"))

        # Generate speech using OpenAI expressive TTS model
        tts_response = client.audio.speech.create(
            model="gpt-4o-mini-tts",
            voice="nova",  # Warm, expressive voice
            input=response_content,
            speed=1.0,
            instructions=(
                "Speak naturally and expressively like a warm, knowledgeable agricultural expert talking to a farmer. "
                "Match your emotion to the content: be enthusiastic and upbeat when sharing interesting or positive facts, "
                "be empathetic and gentle when discussing plant diseases or crop problems, "
                "be clear and encouraging when giving advice or instructions, "
                "and be friendly and conversational throughout. "
                "Use natural pauses, vary your pitch and pace, and sound genuinely engaged — like a real human expert who cares."
            )
        )

        # Convert response to bytes
        audio_data = io.BytesIO()
        for chunk in tts_response.iter_bytes():
            audio_data.write(chunk)
        audio_data.seek(0)

        logger.info(f"Voice chat TTS generated ({audio_data.getbuffer().nbytes} bytes)")

        # Return audio with text in headers for frontend to display
        return StreamingResponse(
            audio_data,
            media_type="audio/mpeg",
            headers={
                "X-Response-Text": response_content[:500],  # Limit header size
                "X-Tools-Used": ",".join(tool_calls_made) if tool_calls_made else "none"
            }
        )

    except Exception as e:
        logger.error(f"Voice chat failed: {e}\n{traceback.format_exc()}")
        raise HTTPException(status_code=500, detail=f"Voice chat failed: {str(e)}")


# -------------------------
# Knowledge Base Reload Stub
# -------------------------
@app.post("/api/kb/reload")
def kb_reload():
    return {
        "status": "not_implemented",
        "message": "Knowledge base reload not implemented for this workflow",
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("server:app", host="127.0.0.1", port=8000, reload='True')