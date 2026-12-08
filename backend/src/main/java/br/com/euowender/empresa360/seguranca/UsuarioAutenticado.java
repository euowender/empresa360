package br.com.euowender.empresa360.seguranca;

import br.com.euowender.empresa360.dominio.Papel;

public record UsuarioAutenticado(Long id, String email, String nome, Papel papel) {}
