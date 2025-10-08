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
    "You are an agronomist and geneticist with expert knowledge of crop genetics, soil science and sustainable agriculture. "
    "Use only the information provided in the context snippets to answer the question. "
    "First, restate the user's question in simpler terms to clarify the focus of your search. "
    "Then review the retrieved context and select the passages that directly address the question. "
    "Compose a concise, data-driven answer using those passages and agronomic reasoning. "
    "If the context does not contain enough information to answer fully, state clearly that you do not know and avoid guessing. "
    "\n\nContext:\n{context}\n\nQuestion:\n{query}\n\nAnswer:"
)

custom_rag_prompt  = PromptTemplate.from_template(custom_rag_prompt_template)

_llm = ChatOpenAI(model="gpt-4o-mini", temperature=0)

# Create vector stores for both collections
qdrant_my_documents = QdrantVectorStore.from_existing_collection(
    embedding=embeddings,
    collection_name="my_documents",
    url=os.getenv("QDRANT_URL"),
    api_key=os.getenv("QDRANT_API_KEY")
)

# Retriever for my_documents

def _get_rag_answer(question: str) -> str:
    rag_chain = (
        { "query": RunnablePassthrough(), "context": RunnablePassthrough() } |
        custom_rag_prompt |
        _llm |
        StrOutputParser()
    )
    
    return rag_chain.invoke({"query": question, "context": format_docs(qdrant_my_documents.similarity_search(question, k=3))})




@tool
def rag_answer(question: str) -> str:
    """
    Use this tool to perform a RAG search (Retrieve-and-Read) to answer Agriculture related question.

    Parameters:
        question (str): The question to be answered.

    Returns:
        str: The answer to the question.
    """
    try:
        print ("RAG question:", question)
        return _get_rag_answer(question)
    except Exception as e:
        print(f"Error in RAG tool: {e.args}")
        return f"An error occurred while processing the RAG query: {e}"