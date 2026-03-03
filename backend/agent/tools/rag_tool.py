from langchain.tools import tool
from langchain_openai import ChatOpenAI
from langchain_core.messages import HumanMessage
from langchain_qdrant import QdrantVectorStore
import os
from langchain_core.prompts import PromptTemplate
from langchain_openai import OpenAIEmbeddings
from dotenv import load_dotenv
from langchain_core.runnables import RunnablePassthrough, RunnableLambda
from langchain_core.output_parsers import StrOutputParser

load_dotenv()

embeddings = OpenAIEmbeddings(model="text-embedding-3-large")

def format_docs(docs):
    return "\n\n".join(doc.page_content for doc in docs)

custom_rag_prompt_template = (
    "You are an expert with knowledge in agricultural sciences and Rise Tech Village ecosystem. "
    "Use only the information provided in the context snippets to answer the question. "
    "First, restate the user's question in simpler terms to clarify the focus. "
    "Then review the retrieved context and select the passages that directly address the question. "
    "Compose a concise, informative answer using those passages. "
    "If the context does not contain enough information to answer fully, state clearly that you do not know and avoid guessing. "
    "\n\nContext:\n{context}\n\nQuestion:\n{query}\n\nAnswer:"
)

custom_rag_prompt  = PromptTemplate.from_template(custom_rag_prompt_template)

_llm = ChatOpenAI(model="gpt-4o-mini", temperature=0)

# Create vector stores for the agronomist collection - with error handling
qdrant_agronomist = None
try:
    # Get API key, use None if empty
    api_key = os.getenv("QDRANT_API_KEY")
    api_key = api_key if api_key else None

    qdrant_agronomist = QdrantVectorStore.from_existing_collection(
        embedding=embeddings,
        collection_name="agronomist",
        url=os.getenv("QDRANT_URL"),
        api_key=api_key
    )
    print("✅ Qdrant collection 'agronomist' loaded successfully")
except Exception as e:
    print(f"⚠️  Warning: Could not load Qdrant collection 'agronomist': {e}")
    print("⚠️  RAG tool will not be available. Run 'python agent/tools/qdrant_tool.py' to initialize.")

# Retriever for agronomist collection

def _get_rag_answer(question: str) -> str:
    if qdrant_agronomist is None:
        return "RAG service is currently unavailable. The agronomist knowledge base has not been initialized. Please contact the administrator to set up the Qdrant collection."

    rag_chain = (
        { "query": RunnablePassthrough(), "context": RunnablePassthrough() } |
        custom_rag_prompt |
        _llm |
        StrOutputParser()
    )

    return rag_chain.invoke({"query": question, "context": format_docs(qdrant_agronomist.similarity_search(question, k=3))})




@tool
def rag_answer(question: str) -> str:
    """
    🔍 RAG Knowledge Base Search Tool - Use this FIRST for agriculture and Rise Tech Village questions!

    This tool searches a comprehensive agricultural knowledge base containing:
    - Agricultural sciences, crop management, soil science, sustainable farming practices
    - Rise Tech Village complete information (company, projects, team, technologies)
    - Rise AI, AiGrow smart agriculture, RAM Studio, Rise Construction, Ceynara
    - Dr. Harsha Subasinghe and the complete Rise ecosystem information
    - IoT greenhouses, smart agriculture solutions, agricultural best practices

    ⚠️ CRITICAL: You MUST use this tool IMMEDIATELY when the user asks about:
    - Rise Tech Village (or "rice tech village" - user may misspell it)
    - Rise AI, AiGrow, RAM Studio, Rise Construction, Ceynara, Dr. Harsha Subasinghe, CodeGen
    - ANY agricultural topics: farming, crops, soil, plant diseases, pest management, agronomy
    - Smart agriculture, IoT greenhouses, sustainable farming
    - Best practices, protocols, guidelines for agriculture

    Do NOT respond with "I don't know" without calling this tool first!

    Parameters:
        question (str): The user's question about agriculture or Rise Tech Village

    Returns:
        str: Detailed answer from the knowledge base
    """
    try:
        print ("🔍 RAG TOOL CALLED - Question:", question)
        result = _get_rag_answer(question)
        print ("✅ RAG TOOL SUCCESS - Answer retrieved")
        return result
    except Exception as e:
        print(f"❌ Error in RAG tool: {e.args}")
        return f"An error occurred while processing the RAG query: {e}"