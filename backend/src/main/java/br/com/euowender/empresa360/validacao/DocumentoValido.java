package br.com.euowender.empresa360.validacao;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;
import java.lang.annotation.*;

@Documented
@Constraint(validatedBy = DocumentoValidator.class)
@Target({ElementType.FIELD, ElementType.PARAMETER})
@Retention(RetentionPolicy.RUNTIME)
public @interface DocumentoValido {
    String message() default "documento inválido (CPF/CNPJ com dígito verificador incorreto)";
    Class<?>[] groups() default {};
    Class<? extends Payload>[] payload() default {};
}
