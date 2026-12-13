from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "postgresql+psycopg2://tornado:tornado@localhost:5432/tornado"

    # NWS asks every client to send an identifying User-Agent with contact info.
    # https://www.weather.gov/documentation/services-web-api
    nws_user_agent: str = "tornado-tracker (your-email@example.com)"

    # How often to poll NWS for active alerts, in seconds.
    poll_interval_seconds: int = 60

    # Set to false in tests or when you want to run ingestion separately.
    enable_polling: bool = True

    # On startup, load data/us_towns.csv and name the tornadoes if the towns table is
    # empty (a fresh database). Set to false in tests.
    auto_load_towns: bool = True

    cors_origins: list[str] = ["http://localhost:5173"]


settings = Settings()
