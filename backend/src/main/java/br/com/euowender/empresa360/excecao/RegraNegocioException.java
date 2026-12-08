package br.com.euowender.empresa360.excecao;

/** Violação de regra de negócio (HTTP 422). */
public class RegraNegocioException extends RuntimeException {
    public RegraNegocioException(String mensagem) { super(mensagem); }
}
