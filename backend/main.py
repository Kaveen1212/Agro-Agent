"""
Command‑line interface for running the LangGraph agent.

This script serves as the entry point for interacting with the agent from
the terminal.  It constructs the workflow defined in :mod:`agent.workflow` and
streams the agent's responses to the console.  The agent runs in continuous
chat mode by default, maintaining conversation context across exchanges.

Usage examples::

    # Start continuous chat
    python main.py

    # You can also pass an initial message
    python main.py "What is the weather in Colombo today?"

The agent will respond by calling the appropriate tools as needed.  To
configure API keys, create a ``.env`` file in the project root with your
``OPENAI_API_KEY`` and ``OPENWEATHERMAP_API_KEY`` values (see
``.env.example`` for a template).  Alternatively, export them as
environment variables before running the script.
"""

from __future__ import annotations

import sys
import hashlib
import getpass
import platform
from typing import Dict, Any

from langchain_core.messages import SystemMessage, HumanMessage

from agent.workflow import build_workflow, AgentState

def run_agent_chat(user_id: str = "default_user", initial_query: str = None) -> None:
    """Run the agent in continuous chat mode.
    
    This function maintains conversation context across multiple exchanges
    by using the same thread_id and building upon the previous messages.
    
    Parameters
    ----------
    user_id : str
        Unique identifier for the user session.
    initial_query : str, optional
        Initial question to start the conversation with.
    """
    app = build_workflow()
    
    config = {
        "configurable": {
            "thread_id": f"{user_id}_session",
            "user_id": user_id
        }
    }
    
    print(f"\n🤖 Agronomics Agent Chat Mode")
    print(f"User ID: {user_id}")
    print("=" * 50)
    print("Type 'quit', 'exit', or press Ctrl+C to end the conversation.")
    print("=" * 50)
    
    # If there's an initial query, process it first
    if initial_query:
        print(f"\n💬 You: {initial_query}")
        print("\n🤖 Agent:")
        print("-" * 30)
        
        input_state: AgentState = {"messages": [HumanMessage(content=initial_query)]}
        
        # Stream the agent's response
        for step in app.stream(input_state, config, stream_mode="values"):
            message = step["messages"][-1]
            try:
                message.pretty_print()
            except Exception:
                print(message)
            sys.stdout.flush()
    
    # Continue with interactive chat
    while True:
        try:
            # Get user input
            user_input = input("\n💬 You: ").strip()
            
            # Check for exit conditions
            if user_input.lower() in ['quit', 'exit', 'q']:
                print("\n👋 Goodbye! Thanks for chatting!")
                break
            
            if not user_input:
                print("Please enter a question or type 'quit' to exit.")
                continue
            
            print("\n🤖 Agent:")
            print("-" * 30)
            
            # Add the human message to continue the conversation
            input_state: AgentState = {"messages": [HumanMessage(content=user_input)]}
            
            # Stream the agent's response
            for step in app.stream(input_state, config, stream_mode="values"):
                message = step["messages"][-1]
                try:
                    message.pretty_print()
                except Exception:
                    print(message)
                sys.stdout.flush()
                
        except (EOFError, KeyboardInterrupt):
            print("\n\n👋 Goodbye! Thanks for chatting!")
            break
        except Exception as e:
            print(f"\n An error occurred: {e}")
            print("Please try again or type 'quit' to exit.")

def get_user_id() -> str:
    """Generate a consistent user ID based on system information."""
    # Create a unique identifier based on username and machine
    username = getpass.getuser()
    machine_name = platform.node()
    
    # Create a hash of username + machine name for consistency
    user_info = f"{username}@{machine_name}"
    user_hash = hashlib.md5(user_info.encode()).hexdigest()[:8]
    
    return f"user_{user_hash}"

def main() -> None:
    """Entry point for the CLI.

    Starts the agent in continuous chat mode. If a query is provided on the 
    command line, it will be used as the initial message to start the conversation.
    """
    user_id = get_user_id()
    
    # Check if there's an initial query from command line
    if len(sys.argv) > 1:
        initial_query = " ".join(sys.argv[1:])
        run_agent_chat(user_id, initial_query)
    else:
        run_agent_chat(user_id)


if __name__ == "__main__":
    main()
