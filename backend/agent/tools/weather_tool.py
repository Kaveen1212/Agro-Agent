"""
Weather information tool.

This module defines a function :func:`get_weather_tool` that returns a
preconfigured OpenWeatherMap API tool.  The tool is loaded via
:func:`langchain.agents.load_tools` and requires both the ``OPENAI_API_KEY``
and ``OPENWEATHERMAP_API_KEY`` environment variables to be set.  The tool
allows the agent to look up current weather conditions for a given
location.

The API keys should be defined in a ``.env`` file in the project root or
exported into the environment before running the agent.  See
``.env.example`` for a template.
"""

import os
from typing import Any

from langchain_community.agent_toolkits.load_tools import load_tools

__all__ = ["get_weather_tool"]


def get_weather_tool(llm: Any):
    """Create and return an OpenWeatherMap tool.

    The OpenWeatherMap tool must be loaded through :func:`langchain.agents.load_tools`.
    The API key is read from the ``OPENWEATHERMAP_API_KEY`` environment
    variable and assigned to ``os.environ['OPENWEATHERMAP_API_KEY']`` before
    loading the tool.  The LLM instance is required because some tools may
    need to send follow‑up queries using the LLM for reasoning.

    Parameters
    ----------
    llm : Any
        The language model instance used by the agent.  This is passed
        through to :func:`load_tools`.

    Returns
    -------
    BaseTool
        A tool that can be invoked to fetch weather information.

    Raises
    ------
    RuntimeError
        If the ``OPENWEATHERMAP_API_KEY`` environment variable is not set.
    """
    api_key = os.getenv("OPENWEATHERMAP_API_KEY")
    if not api_key:
        raise RuntimeError(
            "Environment variable OPENWEATHERMAP_API_KEY is required to "
            "initialise the weather tool.  See `.env.example` for details."
        )

    # Assign the API key into the environment so that the LangChain tool
    # loader picks it up.  LangChain expects this variable to be present.
    os.environ["OPENWEATHERMAP_API_KEY"] = api_key

    # ``load_tools`` returns a list of tools.  We request the OpenWeatherMap
    # tool by name and pick the first element in the returned list.  See
    # https://python.langchain.com/docs/integrations/tools/openweathermap for details.
    weather_tool = load_tools(["openweathermap-api"], llm=llm)[0]

    # Provide a descriptive name and description to aid tool selection.
    weather_tool.name = "openweathermap"
    weather_tool.description = (
        "Use this tool to obtain current weather information for a given city. "
        "Supply a location string (e.g., 'Colombo, Sri Lanka') and the tool will "
        "return current conditions, including temperature and humidity."
    )
    return weather_tool