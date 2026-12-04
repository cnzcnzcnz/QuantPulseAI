"""
AI Service Layer
Handles OpenAI API calls with BYOK pattern and social scraping
"""
from typing import Dict, Any, Optional

from openai import AsyncOpenAI


class AIService:
    """
    AI service for social scraping and synthesis.
    Zero key persistence - all keys are ephemeral per-request.
    """
    
    @staticmethod
    async def scrape_social_intel(
        api_key: str,
        model: str,
        ticker: str
    ) -> Dict[str, Any]:
        """
        Scrape X/Twitter and Threads for catalyst chatter and sentiment.
        
        Args:
            api_key: User's OpenAI API key (ephemeral)
            model: Scraper model (typically gpt-6-luna or gpt-6.1-terra)
            ticker: Asset ticker (e.g., 'IDX:BBCA', 'COMEX:GC1!')
        
        Returns:
            Dict with 'text' (summary) and 'sentiment_score' (-1.0 to +1.0)
        """
        client = AsyncOpenAI(api_key=api_key)
        
        try:
            # Use OpenAI web_search tool (responses.create API)
            response = await client.responses.create(
                model=model,
                tools=[{"type": "web_search"}],
                input=(
                    f"Search recent X (site:x.com), Threads (site:threads.net), and financial news "
                    f"for {ticker}. Extract concrete catalysts, rumors, supply/demand chatter. "
                    f"Filter out bot spam. Return concise bulleted summary and net sentiment score (-1.0 to +1.0)."
                )
            )
            
            output_text = response.output_text or "No social data found."
            
            # Simple sentiment extraction (look for score in output)
            sentiment_score = 0.0
            if "sentiment:" in output_text.lower():
                try:
                    # Extract number after "sentiment:"
                    parts = output_text.lower().split("sentiment:")
                    if len(parts) > 1:
                        score_str = parts[1].split()[0].strip('.,')
                        sentiment_score = float(score_str)
                except:
                    pass
            
            return {
                "text": output_text,
                "sentiment_score": max(-1.0, min(1.0, sentiment_score))
            }
        
        except Exception as e:
            return {
                "text": f"Social intel unavailable: {str(e)}",
                "sentiment_score": 0.0
            }
    
    @staticmethod
    async def generate_synthesis(
        api_key: str,
        model: str,
        prompt: str,
        system_instructions: Optional[str] = None
    ) -> str:
        """
        Generate AI synthesis using chat completions API.
        
        Args:
            api_key: User's OpenAI API key
            model: Model ID
            prompt: User prompt
            system_instructions: Optional system role
        
        Returns:
            Generated text
        """
        client = AsyncOpenAI(api_key=api_key)
        
        messages = []
        if system_instructions:
            messages.append({"role": "system", "content": system_instructions})
        messages.append({"role": "user", "content": prompt})
        
        try:
            response = await client.chat.completions.create(
                model=model,
                messages=messages,
                temperature=0.3
            )
            
            return response.choices[0].message.content or "No output generated."
        
        except Exception as e:
            return f"AI synthesis failed: {str(e)}"
    
    @staticmethod
    async def fetch_available_models(api_key: str) -> list[str]:
        """
        Fetch available OpenAI models for user's API key.
        
        Args:
            api_key: User's OpenAI API key
        
        Returns:
            List of model IDs (filtered to GPT-6.x, O3, O4 families)
        
        Raises:
            Exception: If authentication fails
        """
        client = AsyncOpenAI(api_key=api_key)
        
        models_page = await client.models.list()
        
        # Filter to relevant models
        filtered = [
            m.id for m in models_page.data
            if m.id.startswith(("gpt-", "o3", "o4"))
        ]
        
        return sorted(filtered)
