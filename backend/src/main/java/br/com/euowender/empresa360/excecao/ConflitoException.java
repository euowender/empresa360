package br.com.euowender.empresa360.excecao;

/** Conflito de estado (HTTP 409): transição inválida, saldo insuficiente, duplicidade. */
public class ConflitoException extends RuntimeException {
    public ConflitoException(String mensagem) { super(mensagem); }
}
