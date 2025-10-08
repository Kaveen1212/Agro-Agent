from typing import List

from langchain_core.tools import BaseTool

from .search_tool import search_tool
from .weather_tool import get_weather_tool
from .wikipedia_tool import wikipedia_tool
from .casual_chat import casual_chat_tool
from .agro_tool import get_agro_tool
from .rag_tool import rag_answer
from .plant_disease import analyze_image
from .document_tool import get_document_count_tool

def get_tools(llm) -> List[BaseTool]:


    weather_tool = get_weather_tool(llm)
    agro_tool = get_agro_tool(llm)
    document_count_tool = get_document_count_tool()
    return [wikipedia_tool, agro_tool, weather_tool, casual_chat_tool, search_tool, rag_answer, analyze_image, document_count_tool]


__all__ = ["get_tools"]