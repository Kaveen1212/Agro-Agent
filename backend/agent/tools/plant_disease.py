import os
import base64
from dotenv import load_dotenv
from langchain.tools import tool
from openai import OpenAI

# Load backend .env
env_path = os.path.join(os.path.dirname(__file__), '..', '..', '.env')
load_dotenv(env_path)

# Get OpenAI API Key
OPENAI_API_KEY = os.getenv('OPENAI_API_KEY', '').strip().strip('\'"').strip()

if not OPENAI_API_KEY:
    raise SystemExit("OPENAI_API_KEY must be set in backend/.env")

# Initialize OpenAI client
client = OpenAI(api_key=OPENAI_API_KEY)

@tool
def analyze_image(image_path: str, user_question: str) -> dict:
    """
    Analyze plant images for disease detection using OpenAI GPT-4 Vision API.

    Args:
    - image_path: local path to the image file (required)
    - user_question: specific question about the plant (required)

    Returns:
    Analysis with plant identification, disease detection, and treatment recommendations.
    """
    if not os.path.exists(image_path):
        raise FileNotFoundError(f"Image not found: {image_path}")

    return analyze_plant_image_direct(image_path, user_question)


def analyze_plant_image_direct(image_path: str, user_question: str) -> dict:
    """
    Direct function to analyze plant images using OpenAI Vision API.

    Args:
    - image_path: local path to the image file
    - user_question: specific question about the plant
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

        # System prompt for expert plant analysis
        system_prompt = """You are an expert agricultural botanist and plant pathologist.
Analyze the plant image and provide:

1. **Plant Identification**: Species with confidence level
2. **Health Assessment**: Healthy or issues detected
3. **Disease Detection**: Name, confidence, description, symptoms
4. **Treatment**: Biological/organic and chemical options, prevention methods
5. **Care Instructions**: Watering, sunlight, soil requirements

Provide detailed, actionable information for farmers and gardeners."""

        # Call OpenAI Vision API
        response = client.chat.completions.create(
            model="gpt-4o",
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

        # Extract the analysis
        analysis_text = response.choices[0].message.content

        # Return structured response
        return {
            "analysis": analysis_text,
            "model": response.model,
            "tokens_used": response.usage.total_tokens,
            "image_path": image_path,
            "user_question": user_question
        }

    except Exception as e:
        raise RuntimeError(f"OpenAI Vision API analysis failed: {e}") from e
