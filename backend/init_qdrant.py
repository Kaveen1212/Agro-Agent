"""
Initialize Qdrant collections for the Agro-Agent application.
Run this script once after starting Qdrant Docker container.
"""
from qdrant_client import QdrantClient
from qdrant_client.models import Distance, VectorParams
from dotenv import load_dotenv
import os

load_dotenv()

def init_qdrant_collections():
    """Initialize both required Qdrant collections"""

    qdrant_url = os.getenv("QDRANT_URL", "http://localhost:6333")
    qdrant_api_key = os.getenv("QDRANT_API_KEY", "")

    # Use None if API key is empty (for local Qdrant)
    api_key = qdrant_api_key if qdrant_api_key else None

    print(f"Connecting to Qdrant at {qdrant_url}...")
    client = QdrantClient(url=qdrant_url, api_key=api_key, prefer_grpc=False)

    collections_to_create = [
        {
            "name": "agronomist",
            "description": "Knowledge base for agricultural information"
        },
        {
            "name": "my_documents",
            "description": "User uploaded documents and chat history"
        }
    ]

    # OpenAI text-embedding-3-large has 3072 dimensions
    vector_size = 3072

    for collection_info in collections_to_create:
        collection_name = collection_info["name"]

        try:
            # Check if collection exists
            collections = client.get_collections().collections
            exists = any(c.name == collection_name for c in collections)

            if exists:
                print(f"✅ Collection '{collection_name}' already exists")
            else:
                # Create collection
                client.create_collection(
                    collection_name=collection_name,
                    vectors_config=VectorParams(
                        size=vector_size,
                        distance=Distance.COSINE
                    )
                )
                print(f"✅ Created collection '{collection_name}'")

        except Exception as e:
            print(f"❌ Error with collection '{collection_name}': {e}")

    print("\n✅ Qdrant initialization complete!")
    print("\nNext steps:")
    print("1. Run 'python agent/tools/qdrant_tool.py' to populate the 'agronomist' collection")
    print("2. Start the server with 'python server.py'")

if __name__ == "__main__":
    init_qdrant_collections()
