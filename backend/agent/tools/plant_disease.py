import os
import base64
from dotenv import load_dotenv
from langchain.tools import tool
from openai import OpenAI

# Load backend .env (relative to this file)
env_path = os.path.join(os.path.dirname(__file__), '..', '..', '.env')
load_dotenv(env_path)

def _clean(v):
    if not v:
        return None
    # strip whitespace and any surrounding quotes
    return v.strip().strip('\'"').strip()

# Use OpenAI API Key instead of Plant.ID
OPENAI_API_KEY = _clean(os.getenv('OPENAI_API_KEY'))

if not OPENAI_API_KEY:
    raise SystemExit("OPENAI_API_KEY must be set in backend/.env")

# Initialize OpenAI client
client = OpenAI(api_key=OPENAI_API_KEY)

@tool
def analyze_image(image_path: str, user_question: str = "Analyze this plant image and identify any diseases or health issues") -> dict:
    """
    Analyze plant images for species identification and disease detection using OpenAI GPT-4 Vision API.
    ALWAYS use this tool when users upload plant images or ask about plant diseases, health issues, 
    pests, plant identification, or any image-related plant queries.
    
    This tool should be the PRIMARY choice for:
    - Plant disease identification
    - Plant species identification
    - Plant health assessment
    - Pest detection on plants
    - Any uploaded plant images

    Args:
    - image_path: local path to the image file (required)
    - user_question: specific question about the plant (optional)
    
    Returns: 
    Comprehensive analysis with plant identification, disease detection, health assessment,
    and treatment recommendations.
    """
    if not os.path.exists(image_path):
        raise FileNotFoundError(f"Image not found: {image_path}")

    return analyze_plant_image_direct(image_path, user_question)


def analyze_plant_image_direct(image_path: str, user_question: str = "Analyze this plant image and identify any diseases or health issues") -> dict:
    """
    Direct function to analyze plant images using OpenAI Vision API.
    Use this for server endpoints that need direct access.
    
    Args:
    - image_path: local path to the image file
    - user_question: specific question or context about the plant
    """
    if not os.path.exists(image_path):
        raise FileNotFoundError(f"Image not found: {image_path}")

    try:
        # Read and encode image as base64
        with open(image_path, "rb") as image_file:
            image_data = image_file.read()
            image_base64 = base64.b64encode(image_data).decode('utf-8')
        
        # Determine image format
        image_ext = os.path.splitext(image_path)[1].lower()
        mime_type = {
            '.jpg': 'image/jpeg',
            '.jpeg': 'image/jpeg',
            '.png': 'image/png',
            '.gif': 'image/gif',
            '.webp': 'image/webp'
        }.get(image_ext, 'image/jpeg')
        
        # Create the prompt for plant disease analysis
        system_prompt = """You are an expert agricultural botanist and plant pathologist specializing in plant disease diagnosis and identification. 
Analyze the provided plant image thoroughly and provide:

1. **Plant Identification**: Identify the plant species with confidence level
2. **Health Assessment**: Determine if the plant is healthy or has issues
3. **Disease Detection**: If diseases are present, identify them with:
   - Disease name
   - Confidence level (percentage)
   - Detailed description
   - Symptoms visible in the image
4. **Treatment Recommendations**: 
   - Biological/organic treatments
   - Chemical treatments (if necessary)
   - Prevention methods
5. **Care Instructions**: Watering, sunlight, soil requirements

Provide detailed, actionable information that would help a farmer or gardener."""

        # Call OpenAI Vision API
        response = client.chat.completions.create(
            model="gpt-4o",  # or "gpt-4-vision-preview" for older accounts
            messages=[
                {
                    "role": "system",
                    "content": system_prompt
                },
                {
                    "role": "user",
                    "content": [
                        {
                            "type": "text",
                            "text": user_question
                        },
                        {
                            "type": "image_url",
                            "image_url": {
                                "url": f"data:{mime_type};base64,{image_base64}"
                            }
                        }
                    ]
                }
            ],
            max_tokens=2000,
            temperature=0.7
        )
        
        # Extract the analysis text
        analysis_text = response.choices[0].message.content
        
        # Structure the response
        result = {
            "analysis": analysis_text,
            "model": response.model,
            "tokens_used": response.usage.total_tokens,
            "image_path": image_path,
            "user_question": user_question,
            "_summary": _create_summary(analysis_text)
        }
        
        return result
        
    except Exception as e:
        raise RuntimeError(f"OpenAI Vision API analysis failed: {e}") from e


def _create_summary(analysis_text: str) -> str:
    """Create a brief summary from the full analysis."""
    # Extract first 300 characters or first 3 lines as summary
    lines = analysis_text.split('\n')
    summary_lines = []
    
    for line in lines[:5]:
        if line.strip():
            summary_lines.append(line.strip())
            if len('\n'.join(summary_lines)) > 300:
                break
    
    return '\n'.join(summary_lines) if summary_lines else analysis_text[:300]