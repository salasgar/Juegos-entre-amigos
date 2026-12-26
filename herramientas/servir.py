#!/usr/bin/env python3
"""Servidor de desarrollo: sirve la raíz del repositorio en 127.0.0.1 y sin caché.

Uso: python3 herramientas/servir.py [puerto]     (por defecto 8765; con 0 busca uno libre)
La primera línea que escribe es la dirección, para que la lean las pruebas.
"""
import functools
import http.server
import os
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class Servidor(http.server.SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript; charset=utf-8",
        ".mjs": "text/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".html": "text/html; charset=utf-8",
        ".json": "application/json; charset=utf-8",
        ".svg": "image/svg+xml",
        ".webmanifest": "application/manifest+json; charset=utf-8",
    }

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, *_):
        pass


class ServidorConCola(http.server.ThreadingHTTPServer):
    # El navegador pide decenas de módulos a la vez: con la cola de 5 que trae Python, rechazaría algunos.
    request_queue_size = 128
    daemon_threads = True


def principal():
    puerto = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
    manejador = functools.partial(Servidor, directory=RAIZ)
    with ServidorConCola(("127.0.0.1", puerto), manejador) as servidor:
        print(f"http://127.0.0.1:{servidor.server_address[1]}/", flush=True)
        try:
            servidor.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    principal()
