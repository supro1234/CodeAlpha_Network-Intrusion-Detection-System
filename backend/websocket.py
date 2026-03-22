from fastapi import WebSocket
from typing import List
import json

class ConnectionManager:
    def __init__(self):
        self.active_connections: List[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)
        print(f"[WS] Client connected. Total: {len(self.active_connections)}")

    def disconnect(self, websocket: WebSocket):
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)
        print(f"[WS] Client disconnected. Total: {len(self.active_connections)}")

    async def broadcast(self, message):
        if not self.active_connections:
            return
        
        # Ensure message is JSON-serializable
        try:
            json_str = json.dumps(message)
        except (TypeError, ValueError) as e:
            print(f"[WS] Serialization error: {e}")
            return

        stale = []
        for connection in self.active_connections:
            try:
                await connection.send_text(json_str)
            except Exception as e:
                print(f"[WS] Send error: {e}")
                stale.append(connection)
        
        for s in stale:
            if s in self.active_connections:
                self.active_connections.remove(s)

manager = ConnectionManager()
