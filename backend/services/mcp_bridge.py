"""
Community TradingView MCP Bridge
Spawns and manages the open-source tradingview-mcp-server process
"""
from typing import Optional

from openai import AsyncOpenAI
from agents import Agent, Runner, OpenAIChatCompletionsModel
from agents.mcp import MCPServerStdio


class TradingViewMCPBridge:
    """
    Bridge to community TradingView MCP server.
    Uses OpenAI Agents SDK to spawn stdio-based MCP server.
    """
    
    def __init__(self, timeout_seconds: int = 60):
        """
        Initialize MCP bridge.
        
        Args:
            timeout_seconds: Client session timeout for MCP server
        """
        self.timeout_seconds = timeout_seconds
    
    def get_mcp_server(self) -> MCPServerStdio:
        """
        Spawn community TradingView MCP server instance.
        
        Returns:
            MCPServerStdio instance ready to use with async context manager
        
        Note:
            Requires `uvx` to be installed and `tradingview-mcp-server` available via PyPI.
            Install: `pip install uv` or use system uv installer.
        """
        return MCPServerStdio(
            params={
                "command": "uvx",
                "args": ["--from", "tradingview-mcp-server", "tradingview-mcp"],
            },
            client_session_timeout_seconds=self.timeout_seconds,
        )
    
    async def run_analyst_agent(
        self,
        api_key: str,
        model: str,
        prompt: str,
        system_instructions: Optional[str] = None
    ) -> str:
        """
        Run an analyst agent with TradingView MCP tools.
        
        Args:
            api_key: User's OpenAI API key (ephemeral, not stored)
            model: OpenAI model ID (e.g., 'gpt-6.2-sol')
            prompt: User prompt / analysis request
            system_instructions: Optional system role instructions
        
        Returns:
            Agent's final output text
        
        Raises:
            Exception: If MCP server fails or OpenAI request fails
        """
        # Instantiate user's OpenAI client ephemerally
        user_client = AsyncOpenAI(api_key=api_key)
        
        # Default system instructions if not provided
        if not system_instructions:
            system_instructions = (
                "You are an institutional quantitative equity and commodity analyst. "
                "Use the TradingView MCP tools to verify live technical indicators, "
                "support/resistance levels, and fundamental ratios. "
                "Provide concise, data-driven analysis."
            )
        
        # Spawn MCP server and run agent
        async with self.get_mcp_server() as tv_mcp:
            agent = Agent(
                name="QuantPulseAnalyst",
                model=OpenAIChatCompletionsModel(
                    model=model,
                    openai_client=user_client,
                ),
                instructions=system_instructions,
                mcp_servers=[tv_mcp],
            )
            
            result = await Runner.run(agent, prompt)
            return result.final_output
    
    async def run_screener_agent(
        self,
        api_key: str,
        model: str,
        exchange: str,
        rsi_min: float,
        rsi_max: float,
        require_bullish_ema: bool,
        min_roe: float
    ) -> str:
        """
        Run two-stage screener via TradingView MCP.
        
        Args:
            api_key: User's OpenAI API key
            model: OpenAI model ID
            exchange: Exchange code (IDX, NASDAQ, etc.)
            rsi_min: Minimum RSI(14)
            rsi_max: Maximum RSI(14)
            require_bullish_ema: Whether to require EMA(20) > EMA(50)
            min_roe: Minimum ROE %
        
        Returns:
            Screener output (structured text or JSON)
        """
        user_client = AsyncOpenAI(api_key=api_key)
        
        prompt = (
            f"Execute a two-stage market screen on exchange {exchange}:\n"
            f"Stage 1: Find tickers where RSI(14) is between {rsi_min} and {rsi_max}, "
            f"{'with bullish EMA(20) > EMA(50) alignment' if require_bullish_ema else 'any EMA trend'}.\n"
            f"Stage 2: For top technical matches, verify ROE >= {min_roe}% and search recent "
            f"X/Twitter and Threads posts for catalyst chatter.\n"
            f"Return a structured summary of top 5-10 matches."
        )
        
        system_instructions = (
            "You are a quantitative screener agent. Use TradingView MCP tools to screen markets "
            "based on technical criteria, then enrich matches with fundamental and social checks. "
            "Return concise, actionable results."
        )
        
        return await self.run_analyst_agent(api_key, model, prompt, system_instructions)
