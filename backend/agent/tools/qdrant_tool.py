# ...existing code...
from qdrant_client import QdrantClient
from langchain_openai import OpenAIEmbeddings
from uuid import uuid4
from dotenv import load_dotenv
import os
from pathlib import Path


# Use simple TextLoader for better compatibility
try:
    from langchain_community.document_loaders import TextLoader
except Exception:
    from langchain.document_loaders import TextLoader

from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_qdrant import QdrantVectorStore
# ...existing code...
print("Loading Qdrant vector store...")
load_dotenv()

qdrant_url = os.getenv("QDRANT_URL")
qdrant_api_key = os.getenv("QDRANT_API_KEY")
# Use None if API key is empty (for local Qdrant)
qdrant_api_key = qdrant_api_key if qdrant_api_key else None

embeddings = OpenAIEmbeddings(model="text-embedding-3-large")

splitter = RecursiveCharacterTextSplitter(chunk_size=1000, chunk_overlap=200)

BASE_DIR = Path(__file__).resolve().parents[2]
markdown_path = BASE_DIR / "rise_tech_village.md"

print(f"Loading document from: {markdown_path}")

# Use TextLoader for better compatibility - works with all text-based formats including markdown
loader = TextLoader(str(markdown_path), encoding="utf-8")

data = loader.load()

documents = splitter.split_documents(data)


print(f"Creating Qdrant collection 'agronomist' with {len(documents)} document chunks...")

qdrant = QdrantVectorStore.from_documents(
    documents=documents,
    embedding=embeddings,
    url=qdrant_url,
    prefer_grpc=False,  # Use HTTP instead of gRPC for better compatibility
    api_key=qdrant_api_key,
    collection_name="agronomist",
)

print(f"✅ Successfully created Qdrant collection 'agronomist' with {len(documents)} chunks")
