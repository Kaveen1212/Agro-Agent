import os
from dotenv import load_dotenv
from qdrant_client import QdrantClient

load_dotenv()

client = QdrantClient(
    url=os.getenv("QDRANT_URL"),
    api_key=os.getenv("QDRANT_API_KEY"),
)

# List all collections
collections = client.get_collections()
print("📚 Available collections:")
for collection in collections.collections:
    print(f"  - {collection.name}")
    
# Check my_documents collection
try:
    collection_info = client.get_collection("my_documents")
    print(f"\n✅ Collection 'my_documents' exists")
    print(f"   Points count: {collection_info.points_count}")
    
    # Fixed: Handle different vector config structures
    if hasattr(collection_info.config.params.vectors, 'size'):
        print(f"   Vector size: {collection_info.config.params.vectors.size}")
    elif isinstance(collection_info.config.params.vectors, dict):
        for name, config in collection_info.config.params.vectors.items():
            print(f"   Vector '{name}' size: {config.size}")
    
    # Try to retrieve some points
    points, next_offset = client.scroll(
        collection_name="my_documents",
        limit=5,
        with_payload=True,
        with_vectors=False
    )
    
    print(f"\n📄 Sample documents (showing {len(points)} of {collection_info.points_count}):")
    for i, point in enumerate(points, 1):
        print(f"\n  Document {i}:")
        print(f"    ID: {point.id}")
        if point.payload:
            # Show metadata
            for key, value in point.payload.items():
                if key == 'page_content':
                    print(f"    Content preview: {str(value)[:150]}...")
                else:
                    print(f"    {key}: {value}")
        
except Exception as e:
    print(f"\n❌ Error accessing 'my_documents': {e}")
    import traceback
    traceback.print_exc()

# Test search functionality
print("\n\n🔍 Testing search functionality:")
try:
    from langchain_openai import OpenAIEmbeddings
    from langchain_qdrant import QdrantVectorStore
    
    embeddings = OpenAIEmbeddings(model="text-embedding-3-large")
    
    vectorstore = QdrantVectorStore.from_existing_collection(
        embedding=embeddings,
        collection_name="my_documents",
        url=os.getenv("QDRANT_URL"),
        api_key=os.getenv("QDRANT_API_KEY")
    )
    
    # Test search
    test_query = "What is sustainable agriculture?"
    results = vectorstore.similarity_search(test_query, k=3)
    
    print(f"\n✅ Search test successful!")
    print(f"   Query: '{test_query}'")
    print(f"   Found {len(results)} results:")
    
    for i, doc in enumerate(results, 1):
        print(f"\n   Result {i}:")
        print(f"     Content: {doc.page_content[:200]}...")
        print(f"     Metadata: {doc.metadata}")
        
except Exception as e:
    print(f"\n❌ Search test failed: {e}")
    import traceback
    traceback.print_exc()