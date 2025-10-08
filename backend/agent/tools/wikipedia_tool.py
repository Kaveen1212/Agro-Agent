from langchain_community.retrievers import WikipediaRetriever
from langchain_core.tools import Tool

__all__ = ["wikipedia_tool"]

# Create the retriever
wikipedia_retriever = WikipediaRetriever()

# Wrap it as a proper tool
wikipedia_tool = Tool(
    name="wikipedia_search",
    description=(
        "Use this tool to search Wikipedia for encyclopedic information. "
        "Provide a concise and accurate query. The tool returns a summary of the "
        "top results."
    ),
    func=lambda query: wikipedia_retriever.invoke(query)
)