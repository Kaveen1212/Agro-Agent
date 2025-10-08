"""
Web search tool using DuckDuckGo.

This module provides a simple wrapper around the DuckDuckGo search
capability from :mod:`langchain_community.tools`.  It exposes the
``search_tool`` object, which inherits from :class:`BaseTool` and can be
passed directly into a LangGraph workflow.  When invoked by the agent it
performs a web search and returns the textual result.

DuckDuckGo is used instead of Google because it does not require API keys
and has a generous rate limit.  However, results may occasionally be
blocked or limited; if you need more robust search consider swapping this
out for another provider.
"""

from langchain_community.tools import DuckDuckGoSearchRun

__all__ = ["search_tool"]

# Initialise the search tool at import time.  The object implements the
# BaseTool interface and can be used directly by LangGraph and LangChain.
search_tool: DuckDuckGoSearchRun = DuckDuckGoSearchRun()

# Provide a helpful name and description for the tool; this is used by
# language models to determine when to call it.  Setting these attributes
# here ensures that they are available when the tool is bound to an LLM.
search_tool.name = "duckduckgo_search"
search_tool.description = (
    "Use this tool to search the web for up‑to‑date information. "
    "Provide a concise and accurate query. The tool returns a summary of the "
    "top results."
)