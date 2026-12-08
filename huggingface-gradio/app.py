"""Empresa360 API rodando num Space Gradio gratuito do Hugging Face.

O Space Gradio exige um app.py; aqui ele serve como casca e proxy:
baixa o JDK 21 e o Maven, clona o repositório público do Empresa360,
compila o backend Spring Boot e sobe o JAR na porta interna 7861.
Um proxy HTTP na porta pública 7860 repassa tudo para o Java assim
que ele fica pronto; antes disso responde uma página de espera.
"""

import http.client
import os
import subprocess
import threading
import time
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORTA_PUBLICA = 7860
PORTA_JAVA = 7861
WORK = "/tmp/empresa360"
JDK_URL = "https://api.adoptium.net/v3/binary/latest/21/ga/linux/x64/jdk/hotspot/normal/eclipse"
MAVEN_URL = "https://archive.apache.org/dist/maven/maven-3/3.9.9/binaries/apache-maven-3.9.9-bin.tar.gz"
REPO_URL = "https://github.com/euowender/empresa360.git"

estado = {"pronto": False, "erro": None, "etapa": "iniciando"}


def preparar_e_subir():
    try:
        os.makedirs(WORK, exist_ok=True)
        os.chdir(WORK)

        estado["etapa"] = "baixando JDK 21"
        urllib.request.urlretrieve(JDK_URL, "jdk.tar.gz")
        subprocess.run(["tar", "-xzf", "jdk.tar.gz"], check=True)
        jdk = next(d for d in os.listdir(".") if d.startswith("jdk-"))
        env = dict(os.environ)
        env["JAVA_HOME"] = os.path.join(WORK, jdk)
        env["PATH"] = os.path.join(WORK, jdk, "bin") + ":" + env["PATH"]

        estado["etapa"] = "baixando Maven"
        urllib.request.urlretrieve(MAVEN_URL, "maven.tar.gz")
        subprocess.run(["tar", "-xzf", "maven.tar.gz"], check=True)
        mvn = os.path.join(WORK, "apache-maven-3.9.9", "bin", "mvn")

        estado["etapa"] = "clonando repositório"
        if not os.path.isdir("empresa360"):
            subprocess.run(["git", "clone", "--depth", "1", REPO_URL, "empresa360"], check=True)

        estado["etapa"] = "compilando backend (pode levar alguns minutos)"
        subprocess.run(
            [mvn, "-B", "-q", "package", "-DskipTests"],
            cwd=os.path.join(WORK, "empresa360", "backend"),
            env=env,
            check=True,
        )

        estado["etapa"] = "subindo o servidor Java"
        alvo = os.path.join(WORK, "empresa360", "backend", "target")
        jar = next(os.path.join(alvo, f) for f in os.listdir(alvo) if f.endswith(".jar"))
        env["PORT"] = str(PORTA_JAVA)
        env.setdefault("SPRING_PROFILES_ACTIVE", "prod")
        proc = subprocess.Popen([os.path.join(WORK, jdk, "bin", "java"), "-jar", jar], env=env)

        for _ in range(150):
            time.sleep(2)
            try:
                with urllib.request.urlopen(
                    f"http://127.0.0.1:{PORTA_JAVA}/actuator/health", timeout=3
                ) as r:
                    if r.status == 200:
                        estado["pronto"] = True
                        estado["etapa"] = "no ar"
                        break
            except Exception:
                if proc.poll() is not None:
                    raise RuntimeError(f"O servidor Java encerrou com código {proc.returncode}")
        proc.wait()
        estado["pronto"] = False
        estado["erro"] = f"O servidor Java encerrou com código {proc.returncode}"
    except Exception as e:  # noqa: BLE001
        estado["erro"] = str(e)
        estado["etapa"] = "erro"


class Proxy(BaseHTTPRequestHandler):
    def _repassar(self):
        if not estado["pronto"]:
            corpo = (
                "<h1>Empresa360 API</h1>"
                f"<p>Subindo o servidor… etapa atual: {estado['etapa']}.</p>"
                + (f"<p>Erro: {estado['erro']}</p>" if estado["erro"] else "")
            ).encode()
            self.send_response(503)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Retry-After", "15")
            self.end_headers()
            self.wfile.write(corpo)
            return

        tamanho = int(self.headers.get("Content-Length") or 0)
        corpo_req = self.rfile.read(tamanho) if tamanho else None
        cabecalhos = {
            k: v
            for k, v in self.headers.items()
            if k.lower() not in ("host", "content-length", "connection")
        }
        conexao = http.client.HTTPConnection("127.0.0.1", PORTA_JAVA, timeout=120)
        try:
            conexao.request(self.command, self.path, body=corpo_req, headers=cabecalhos)
            resposta = conexao.getresponse()
            dados = resposta.read()
            self.send_response(resposta.status)
            for k, v in resposta.getheaders():
                if k.lower() not in ("transfer-encoding", "connection", "content-length"):
                    self.send_header(k, v)
            self.send_header("Content-Length", str(len(dados)))
            self.end_headers()
            self.wfile.write(dados)
        finally:
            conexao.close()

    do_GET = _repassar
    do_POST = _repassar
    do_PUT = _repassar
    do_DELETE = _repassar
    do_PATCH = _repassar
    do_OPTIONS = _repassar

    def log_message(self, *args):
        pass


def main():
    threading.Thread(target=preparar_e_subir, daemon=True).start()
    servidor = ThreadingHTTPServer(("0.0.0.0", PORTA_PUBLICA), Proxy)
    servidor.serve_forever()


if __name__ == "__main__":
    main()
