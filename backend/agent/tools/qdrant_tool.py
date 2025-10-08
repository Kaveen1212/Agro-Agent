# ...existing code...
from qdrant_client import QdrantClient
from langchain_openai import OpenAIEmbeddings
from uuid import uuid4
from dotenv import load_dotenv
import os
from pathlib import Path


# Prefer the community loader (new location). Fall back to langchain.document_loaders if needed.
try:
    from langchain_community.document_loaders import UnstructuredMarkdownLoader, TextLoader
    unstructured_loader_available = True
except Exception:
    # langchain_community not available; fall back to older imports
    from langchain.document_loaders import TextLoader, UnstructuredMarkdownLoader
    unstructured_loader_available = True if UnstructuredMarkdownLoader is not None else False

from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_qdrant import QdrantVectorStore
# ...existing code...
print("Loading Qdrant vector store...")
load_dotenv()

qdrant_url = os.getenv("QDRANT_URL")
qdrant_api_key = os.getenv("QDRANT_API_KEY")


embeddings = OpenAIEmbeddings(model="text-embedding-3-large")

splitter = RecursiveCharacterTextSplitter(chunk_size=1000, chunk_overlap=200)

BASE_DIR = Path(__file__).resolve().parents[2]
markdown_path = BASE_DIR / "rise_tech_village.md"

print (markdown_path)



if unstructured_loader_available and UnstructuredMarkdownLoader is not None:
    try:
        loader = UnstructuredMarkdownLoader(str(markdown_path))
    except ModuleNotFoundError:
        loader = TextLoader(str(markdown_path), encoding="utf-8")
else:
    loader = TextLoader(str(markdown_path), encoding="utf-8")

data = loader.load()

documents = splitter.split_documents(data)


qdrant = QdrantVectorStore.from_documents(
        documents=documents,
            embedding=embeddings,
                url=qdrant_url,
                    prefer_grpc=True,
                        api_key=qdrant_api_key,
                            collection_name="my_documents",
                            )
