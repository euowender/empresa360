package br.com.euowender.empresa360.validacao;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

public class DocumentoValidator implements ConstraintValidator<DocumentoValido, String> {
    @Override
    public boolean isValid(String valor, ConstraintValidatorContext contexto) {
        if (valor == null || valor.isBlank()) return true; // @NotBlank cuida da presença
        return DocumentoUtil.documentoValido(valor);
    }
}
