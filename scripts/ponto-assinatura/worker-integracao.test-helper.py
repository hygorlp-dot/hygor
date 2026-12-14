"""Fixture HTTP de ensaio: CA sintética, SQLite temporário e somente loopback.

Não usar para operação. O entrypoint worker.main continua exigindo produção.
Reutiliza o certificado efêmero dos testes; não lê configuração/certificado real.
"""
import json
import logging
import os
import threading
from http.server import HTTPServer
from test_assinador import AssinaturaTests
from worker import handler


def main():
    token = os.environ.get('PONTO_INTEGRACAO_TOKEN', '')
    if len(token) < 32:
        raise SystemExit('TOKEN_DE_TESTE_AUSENTE')
    logging.disable(logging.CRITICAL)
    fixture = AssinaturaTests()
    fixture.setUp()
    server = None
    try:
        fixture.config['cofreArquivo'] = str(fixture.root / 'cofre-sintetico.sqlite')
        server = HTTPServer(('127.0.0.1', 0), handler(fixture.config, token))
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        print(json.dumps({'url': 'http://127.0.0.1:' + str(server.server_port), 'sintetico': True}), flush=True)
        input()  # stdin fechado ou linha enviada pelo teste encerra o servidor.
    except EOFError:
        pass
    finally:
        if server:
            server.shutdown()
            server.server_close()
        fixture.tearDown()


if __name__ == '__main__':
    main()
