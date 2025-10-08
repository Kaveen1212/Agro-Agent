import os
from typing import List, Optional
from dotenv import load_dotenv
from langchain_openai import OpenAIEmbeddings
from langchain_community.document_loaders import PyPDFLoader
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_community.vectorstores import Qdrant
from qdrant_client import QdrantClient
from langchain.schema import Document


load_dotenv()


class EmbeddingsManager:
    def __init__(self, collection_name="my_documents", embedding_model="text-embedding-3-large"):
        self.collection_name = collection_name
        self.embedding_model = embedding_model

        # Prefer secrets.toml, fallback to .env
        self.qdrant_url = os.getenv("QDRANT_URL")
        self.qdrant_api_key = os.getenv("QDRANT_API_KEY")
        self.openai_api_key = os.getenv("OPENAI_API_KEY")

        if not self.openai_api_key:
            raise ValueError("❌ Missing OPENAI_API_KEY")
        if not self.qdrant_url:
            raise ValueError("❌ Missing QDRANT_URL")

        # OpenAI embeddings
        self.embeddings = OpenAIEmbeddings(
            model=self.embedding_model,
            openai_api_key=self.openai_api_key,
        )

        # Qdrant client
        self.client = QdrantClient(
            url=self.qdrant_url,
            api_key=self.qdrant_api_key,
            prefer_grpc=False,
        )

    def create_embeddings(self, pdf_path: str):
        if not os.path.exists(pdf_path):
            raise FileNotFoundError(f"❌ File {pdf_path} not found")

        # Use PyPDFLoader instead of UnstructuredPDFLoader (simpler, no extra deps)
        loader = PyPDFLoader(pdf_path)
        docs = loader.load()
        
        if not docs:
            raise ValueError("❌ No content in PDF")

        text_splitter = RecursiveCharacterTextSplitter(
            chunk_size=1000, 
            chunk_overlap=250
        )
        splits = text_splitter.split_documents(docs)

        if not splits:
            raise ValueError("❌ No text chunks created")

        try:
            # Add to existing collection (don't recreate)
            vectorstore = Qdrant(
                client=self.client,
                embeddings=self.embeddings,
                collection_name=self.collection_name,
            )
            
            # Add documents to existing collection
            vectorstore.add_documents(splits)
            
        except Exception as e:
            # If collection doesn't exist or has issues, try to create with force_recreate
            try:
                Qdrant.from_documents(
                    splits,
                    self.embeddings,
                    url=self.qdrant_url,
                    api_key=self.qdrant_api_key,
                    prefer_grpc=False,
                    collection_name=self.collection_name,
                    force_recreate=True,
                )
            except Exception as e2:
                raise ConnectionError(f"❌ Failed to connect to Qdrant: {e2}")

        return f"✅ Embeddings created! Added {len(splits)} chunks to collection '{self.collection_name}'"
    
    def add_text_chunks(self, texts: List[str], metadatas: Optional[List[dict]] = None):
        """Add text chunks directly to the vector store"""
        if not texts:
            raise ValueError("❌ No text provided")
        
        # Create Document objects
        documents = []
        for i, text in enumerate(texts):
            metadata = metadatas[i] if metadatas and i < len(metadatas) else {}
            documents.append(Document(page_content=text, metadata=metadata))
        
        try:
            vectorstore = Qdrant(
                client=self.client,
                embeddings=self.embeddings,
                collection_name=self.collection_name,
            )
            vectorstore.add_documents(documents)
            
        except Exception as e:
            raise ConnectionError(f"❌ Failed to add text chunks: {e}")
        
        return f"✅ Added {len(documents)} text chunks to collection '{self.collection_name}'"

    def get_vectorstore(self):
        return Qdrant(
            client=self.client,
            embeddings=self.embeddings,
            collection_name=self.collection_name,
        )
    
if __name__ == "__main__":
    # Quick test to verify method exists
    manager = EmbeddingsManager()
    print("✅ EmbeddingsManager methods:", dir(manager))
    print("✅ add_text_chunks exists:", hasattr(manager, 'add_text_chunks'))