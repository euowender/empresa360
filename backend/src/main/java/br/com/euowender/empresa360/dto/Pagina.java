package br.com.euowender.empresa360.dto;

import org.springframework.data.domain.Page;
import java.util.List;

/** Envelope de paginação no formato do contrato: content, totalElements, totalPages, number, size. */
public record Pagina<T>(List<T> content, long totalElements, int totalPages, int number, int size) {

    public static <T> Pagina<T> de(Page<T> pagina) {
        return new Pagina<>(pagina.getContent(), pagina.getTotalElements(),
                pagina.getTotalPages(), pagina.getNumber(), pagina.getSize());
    }
}
