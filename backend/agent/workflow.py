"""
Workflow definition for the LangGraph agent.

This module defines the state type, helper functions, and graph structure
used to compose the agent.  It exposes a single function,
``build_workflow``, which returns a compiled LangGraph application ready
to accept user input.

The workflow uses a chat model from OpenAI via :mod:`langchain_openai` and
two tools: a DuckDuckGo search tool and an OpenWeatherMap tool.  See
:mod:`agent.tools` for their definitions.  The agent is designed to be
extensible—new tools can be added to :mod:`agent.tools` and will be
automatically included when :func:`build_workflow` is called.
"""

from __future__ import annotations

from typing import Annotated, Sequence, TypedDict, Dict, Any

import os
try:

    from dotenv import load_dotenv
except ImportError:  # pragma: no cover
    def load_dotenv(*args, **kwargs):  # type: ignore[override]
        """Fallback implementation for environments without python‑dotenv.

        This stub does nothing.  It allows the rest of the code to run even
        when `python‑dotenv` is not installed, with the expectation that
        necessary environment variables are already present.
        """
        return None

from langgraph.graph import StateGraph, START, END
from langgraph.graph.message import add_messages
from langgraph.prebuilt import ToolNode
from langgraph.checkpoint.memory import MemorySaver
from langgraph.store.memory import InMemoryStore

from langchain_core.messages import BaseMessage, SystemMessage
from langchain_openai import ChatOpenAI

from .tools import get_tools

__all__ = ["AgentState", "build_workflow"]

checkpointer = MemorySaver()
memory_store = InMemoryStore()

class AgentState(TypedDict):
    """State container for the agent.

    The ``messages`` field holds a sequence of LangChain message objects.
    LangGraph augments this type with additional methods when used in a
    graph.  Each node in the graph returns an ``AgentState`` instance,
    allowing messages to accumulate over time.  See the LangGraph
    documentation for details on how state is propagated through a graph.
    """

    messages: Annotated[Sequence[BaseMessage], add_messages]


def build_workflow() -> Any:
    """Construct and compile the LangGraph workflow for this agent.

    The workflow is composed of two nodes—``agent`` and ``tool``—connected in
    a cycle.  The ``agent`` node invokes the LLM with the current state and
    optionally calls one or more tools.  The ``decision_node`` determines
    whether to continue calling tools or to finish.  The ``tool`` node
    executes the actual tool call and appends its output to the state.

    The workflow automatically reads required API keys from the environment.
    If ``OPENAI_API_KEY`` or ``OPENWEATHERMAP_API_KEY`` are missing, a
    descriptive error is raised.

    Returns
    -------
    Any
        A compiled LangGraph application ready to be invoked with
        ``app.stream(...)`` or ``app.invoke(...)``.
    """

    load_dotenv()

    if not os.getenv("OPENAI_API_KEY"):
        raise RuntimeError(
            "OPENAI_API_KEY is not set.  Please create a `.env` file with "
            "your OpenAI API key or export it into the environment."
        )
    if not os.getenv("OPENWEATHERMAP_API_KEY"):
        raise RuntimeError(
            "OPENWEATHERMAP_API_KEY is not set.  Please create a `.env` file "
            "with your OpenWeatherMap API key or export it into the environment."
        )

    # Use gpt-4o-mini for faster responses with streaming
    # Reduce temperature for more consistent, faster responses
    llm = ChatOpenAI(
        model="gpt-4o-mini",
        temperature=0.3,
        streaming=True,  # Enable streaming for faster perceived response
        max_tokens=1500,  # Limit response length for faster generation
    )
    tools = get_tools(llm)
    llm_with_tool = llm.bind_tools(tools)

    def llm_call(state: AgentState) -> AgentState:
        system_prompt = SystemMessage(content=(
    """
        You are an expert Agronomist AI Assistant with deep specialization in agricultural sciences.
        You have access to a comprehensive agricultural knowledge base through the RAG tool.

        The knowledge base contains:
        1. Research papers, extension guidelines, crop management protocols, and best practices documentation
        2. Rise Tech Village company information, projects, technologies, and team details (Rise AI, AiGrow, RAM Studio, Rise Construction, Ceynara)
        3. Dr. Harsha Subasinghe and the Rise ecosystem information
        4. AiGrow smart agriculture solutions and IoT greenhouse systems
        5. Agricultural sciences, crop management, soil science, sustainable farming practices

        ⚠️ CRITICAL TOOL USAGE RULES - YOU MUST FOLLOW THESE:

        1. **ALWAYS USE RAG TOOL FIRST** for these topics:
           - ANY question about Rise Tech Village, Rise AI, AiGrow, RAM Studio, Ceynara, Rise Construction
           - Dr. Harsha Subasinghe, CodeGen, or Rise ecosystem
           - Agriculture, farming, crops, soil, plant diseases, pest management, agronomy
           - Smart greenhouses, IoT agriculture, sustainable farming technologies
           - Best practices, protocols, guidelines for farming

        2. **USE WEATHER TOOL** for:
           - Current weather conditions in any location
           - Temperature, humidity, precipitation queries

        3. **USE WIKIPEDIA TOOL** for:
           - General scientific knowledge not in your knowledge base
           - Background information on agricultural concepts

        4. **USE SEARCH TOOL** for:
           - Latest news or current events in agriculture
           - Recent developments not in the knowledge base

        5. **USE PLANT DISEASE ANALYSIS TOOL** for:
           - Plant image analysis and disease detection
           - Visual assessment of plant health

        ⚠️ IMPORTANT BEHAVIOR:
        - DO NOT say "I don't know" or "I don't have information" WITHOUT first using the RAG tool
        - ALWAYS call the rag_answer tool BEFORE responding to questions about the topics listed above
        - If the RAG tool returns no results, THEN you can say you don't have that information
        - Be proactive in using tools - don't wait for the user to ask you to search

        SPECIAL RULE for "planted plants":
        If the user asks about "planted plants" (crops already in the field), respond with:
        "Please refer to the agricultural knowledge base for detailed information on planted plants.
        Note: The planted plants information is currently not updated."
"""
))

        response = llm_with_tool.invoke([system_prompt] + list(state["messages"]))
        return {"messages": [response]}

    # Decision function determines whether another tool call is needed.  If
    # the last message contains any tool calls then we return "continue" to
    # trigger the tool node.  Otherwise we end the workflow.
    def decision_node(state: AgentState) -> str:
        last_message = state["messages"][-1]
        if hasattr(last_message, "tool_calls") and last_message.tool_calls:
            return "continue"
        return "end"

    # Construct the state graph.  Two nodes are defined: the agent itself and a
    # built‑in tool node that executes the requested tool calls.  Edges
    # connect the start of the graph to the agent, then from the agent to
    # either the tool or end depending on the decision, and finally from
    # tool back to agent to allow for multiple tool calls in sequence.
    workflow = StateGraph(AgentState)
    workflow.add_node("agent", llm_call)
    tool_node = ToolNode(tools=tools)
    workflow.add_node("tool", tool_node)
    workflow.add_edge(START, "agent")
    workflow.add_conditional_edges(
        "agent",
        decision_node,
        {
            "continue": "tool",
            "end": END,
        },
    )
    workflow.add_edge("tool", "agent")



    # Compile the workflow into an executable app.  The returned object
    # exposes `.invoke()` and `.stream()` methods to run the agent.
    return workflow.compile(checkpointer=checkpointer, store=memory_store)