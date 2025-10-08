import os
import json
from langchain_core.tools import Tool

__all__ = ["get_document_count_tool"]

DOCUMENTS_METADATA_FILE = "uploads/documents/metadata.json"

def count_documents(query: str = "") -> str:
    """Count the number of documents uploaded to the system."""
    try:
        if not os.path.exists(DOCUMENTS_METADATA_FILE):
            return "No documents have been uploaded to the system yet."

        with open(DOCUMENTS_METADATA_FILE, 'r', encoding='utf-8') as f:
            content = f.read().strip()
            documents = json.loads(content) if content else []

        count = len(documents)

        if count == 0:
            return "No documents have been uploaded to the system yet."
        elif count == 1:
            doc = documents[0]
            return f"There is 1 document uploaded to the system:\n- {doc.get('filename', 'Unknown')} (uploaded on {doc.get('upload_date', 'Unknown date')[:10]})"
        else:
            # Create a detailed response with document list
            response = f"There are {count} documents uploaded to the system:\n\n"
            for i, doc in enumerate(documents, 1):
                filename = doc.get('filename', 'Unknown')
                upload_date = doc.get('upload_date', 'Unknown date')[:10]
                response += f"{i}. {filename} (uploaded on {upload_date})\n"

            return response

    except Exception as e:
        return f"Error retrieving document count: {str(e)}"


def get_document_count_tool() -> Tool:
    """Create and return a document count tool."""

    document_count_tool = Tool(
        name="document_counter",
        description=(
            "Use this tool to count how many documents have been uploaded to the system. "
            "This tool provides information about the total number of PDF documents in the knowledge base. "
            "Use this when the user asks questions like 'how many documents', 'how many PDFs', "
            "'how many files uploaded', 'document count', etc."
        ),
        func=count_documents
    )

    return document_count_tool