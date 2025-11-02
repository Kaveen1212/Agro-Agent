import os
from typing import List, Optional
from dotenv import load_dotenv
from langchain_openai import OpenAIEmbeddings
from langchain_community.document_loaders import PyPDFLoader
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_community.vectorstores import Qdrant
from qdrant_client import QdrantClient
from langchain_core.documents import Document
import pandas as pd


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

    def create_embeddings_from_excel(self, excel_path: str):
        """Extract text from Excel file and create embeddings"""
        if not os.path.exists(excel_path):
            raise FileNotFoundError(f"❌ File {excel_path} not found")

        try:
            # Read Excel file (supports both .xlsx and .xls)
            df = pd.read_excel(excel_path, sheet_name=None)  # Read all sheets

            if not df:
                raise ValueError("❌ No sheets found in Excel file")

            # Process each sheet
            all_documents = []
            for sheet_name, sheet_df in df.items():
                # Convert DataFrame to text representation
                # Include headers and rows
                text_content = f"Sheet: {sheet_name}\n\n"
                text_content += f"Columns: {', '.join(str(col) for col in sheet_df.columns)}\n\n"

                # Convert rows to text
                for idx, row in sheet_df.iterrows():
                    row_text = " | ".join(f"{col}: {val}" for col, val in row.items() if pd.notna(val))
                    text_content += f"Row {idx + 1}: {row_text}\n"

                # Create a document for this sheet
                doc = Document(
                    page_content=text_content,
                    metadata={
                        "source": excel_path,
                        "sheet_name": sheet_name,
                        "row_count": len(sheet_df),
                        "column_count": len(sheet_df.columns)
                    }
                )
                all_documents.append(doc)

            if not all_documents:
                raise ValueError("❌ No content extracted from Excel")

            # Split documents into chunks
            text_splitter = RecursiveCharacterTextSplitter(
                chunk_size=1000,
                chunk_overlap=250
            )
            splits = text_splitter.split_documents(all_documents)

            if not splits:
                raise ValueError("❌ No text chunks created from Excel")

            try:
                # Add to existing collection
                vectorstore = Qdrant(
                    client=self.client,
                    embeddings=self.embeddings,
                    collection_name=self.collection_name,
                )
                vectorstore.add_documents(splits)

            except Exception as e:
                # If collection doesn't exist, create it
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

            return f"✅ Embeddings created! Added {len(splits)} chunks from {len(df)} sheets to collection '{self.collection_name}'"

        except Exception as e:
            raise ValueError(f"❌ Failed to process Excel file: {e}")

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