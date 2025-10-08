import os
import requests
from typing import Any
from langchain_core.tools import Tool

__all__ = ["get_agro_tool"]

def agro_api_call(query: str) -> str:
    """Make calls to AgroMonitoring API for agricultural data."""
    
    api_key = os.getenv("AGRO_API")
    if not api_key:
        return "Error: AGRO_API key not configured"
    
    # Base URL for AgroMonitoring API
    base_url = "http://api.agromonitoring.com/agro/1.0"
    
    try:
        # This is a basic implementation - you'll need to enhance this
        # based on the specific AgroMonitoring API endpoints you want to use
        
        # For now, let's implement a simple polygon list endpoint
        url = f"{base_url}/polygons"
        params = {"appid": api_key}
        
        response = requests.get(url, params=params)
        response.raise_for_status()
        
        data = response.json()
        
        if not data:
            return "No polygons found. You may need to create some field polygons first."
        
        # Format the response
        result = "Available field polygons:\n"
        for polygon in data[:5]:  # Limit to first 5 polygons
            result += f"- ID: {polygon.get('id', 'N/A')}, Name: {polygon.get('name', 'Unnamed')}\n"
        
        return result
        
    except requests.exceptions.RequestException as e:
        return f"Error calling AgroMonitoring API: {str(e)}"
    except Exception as e:
        return f"Error processing AgroMonitoring data: {str(e)}"

def get_agro_tool(llm: Any):
    """Create and return an AgroMonitoring API tool."""
    
    api_key = os.getenv("AGRO_API")
    if not api_key:
        raise RuntimeError(
            "Environment variable AGRO_API is required to "
            "initialise the AgroMonitoring tool. See `.env.example` for details."
        )
    
    agro_tool = Tool(
        name="agromonitoring",
        description=(
            "Use this tool to access AgroMonitoring API for agricultural field data. "
            "This tool can help retrieve information about field polygons, satellite imagery, "
            "vegetation indices, weather data for agricultural fields, and soil data. "
            "Provide your query about agricultural monitoring needs."
        ),
        func=agro_api_call
    )
    
    return agro_tool