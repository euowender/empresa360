package br.com.euowender.empresa360.seguranca;

import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;

/** Escreve ProblemDetail (RFC 7807) direto na resposta, usado pelos handlers de segurança. */
public final class ProblemasHttp {

    private ProblemasHttp() {}

    public static void escrever(HttpServletResponse response, int status, String titulo, String detalhe,
                                String tipo, String instancia) throws IOException {
        response.setStatus(status);
        response.setContentType("application/problem+json");
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        String json = "{"
                + "\"type\":\"https://empresa360.local/problemas/" + tipo + "\","
                + "\"title\":\"" + escapar(titulo) + "\","
                + "\"status\":" + status + ","
                + "\"detail\":\"" + escapar(detalhe) + "\","
                + "\"instance\":\"" + escapar(instancia) + "\""
                + "}";
        response.getWriter().write(json);
    }

    private static String escapar(String valor) {
        return valor == null ? "" : valor.replace("\\", "\\\\").replace("\"", "\\\"");
    }
}
