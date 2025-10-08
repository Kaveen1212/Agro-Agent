"""
Agent package
This package contains the core logic for building and running a simple
LangGraph‑based AI agent.  The agent is broken up into two parts:

* Tools live in the :mod:`agent.tools` subpackage.  Each tool exposes a
  single capability (for example, performing a web search or fetching
  current weather).  New tools can be added by creating a new module
  under :mod:`agent.tools` and returning a LangChain ``BaseTool``.
* The workflow definition lives in :mod:`agent.workflow`.  It wires
  together the language model and tools into a stateful graph using
  LangGraph's primitives.

To run the agent from the command line, see :mod:`main` in the project
root.
"""

from importlib.metadata import version as _version  # pragma: no cover

__all__ = ["workflow", "tools"]

try:
    __version__ = _version(__name__)
except Exception:
    # If the package is not installed (for example, when running from a
    # cloned repository), fall back to a placeholder version.  This
    # approach avoids import errors in development environments.
    __version__ = "0.0.0"