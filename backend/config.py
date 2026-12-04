"""
QuantPulse AI Backend Configuration
"""
import os
from pathlib import Path
from typing import List, Optional

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables and .env file."""
    
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore"
    )
    
    # Server Configuration
    host: str = "0.0.0.0"
    port: int = 8000
    reload: bool = True
    
    # CORS Configuration
    cors_origins: str = "http://localhost:3000,http://localhost:8080,http://127.0.0.1:5500"
    
    # Firebase Configuration
    firebase_service_account: Optional[str] = None
    
    # MCP Server Configuration
    tradingview_mcp_timeout: int = 60
    
    # Logging
    log_level: str = "INFO"
    
    @property
    def cors_origins_list(self) -> List[str]:
        """Parse CORS origins from comma-separated string."""
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]
    
    @property
    def firebase_service_account_path(self) -> Optional[Path]:
        """Return Path object for Firebase service account if configured."""
        if self.firebase_service_account and os.path.exists(self.firebase_service_account):
            return Path(self.firebase_service_account)
        return None


# Singleton instance
settings = Settings()
