from fastapi import WebSocket


class ConnectionManager:
    """Keeps a list of everyone currently connected, and can message all of them."""

    def __init__(self):
        self.connections: list[WebSocket] = []


    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.connections.append(websocket)


    def disconnect(self, websocket: WebSocket):
        if websocket in self.connections:
            self.connections.remove(websocket)


    async def broadcast(self, message: dict):
        # list(...) makes a copy, because disconnect() may remove from the
        # original list while we're looping over it
        for websocket in list(self.connections):
            try:
                await websocket.send_json(message)
            except Exception:
                self.disconnect(websocket)


manager = ConnectionManager()