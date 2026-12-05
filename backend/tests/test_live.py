import asyncio

from app.live import ConnectionManager


class FakeSocket:
    """Stands in for a browser connection. Records what it was sent."""

    def __init__(self, fail=False):
        self.fail = fail
        self.sent = []

    async def accept(self):
        pass

    async def send_json(self, message):
        if self.fail:
            raise RuntimeError("connection closed")
        self.sent.append(message)


def test_broadcast_sends_to_everyone():
    manager = ConnectionManager()
    a, b = FakeSocket(), FakeSocket()
    asyncio.run(manager.connect(a))
    asyncio.run(manager.connect(b))

    asyncio.run(manager.broadcast({"hello": 1}))

    assert a.sent == [{"hello": 1}]
    assert b.sent == [{"hello": 1}]


def test_broadcast_drops_dead_connections():
    manager = ConnectionManager()
    dead, good = FakeSocket(fail=True), FakeSocket()
    asyncio.run(manager.connect(dead))
    asyncio.run(manager.connect(good))

    asyncio.run(manager.broadcast({"x": 1}))

    assert manager.connections == [good]
    assert good.sent == [{"x": 1}]