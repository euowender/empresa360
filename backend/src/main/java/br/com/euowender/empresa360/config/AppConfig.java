package br.com.euowender.empresa360.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springdoc.core.models.GroupedOpenApi;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Clock;

@Configuration
public class AppConfig {

    /** Relógio injetável: facilita testes determinísticos. */
    @Bean
    public Clock relogio() {
        return Clock.systemDefaultZone();
    }

    @Bean
    public OpenAPI openApi() {
        return new OpenAPI()
                .info(new Info().title("Empresa360 API").version("1.0.0")
                        .description("ERP Empresa360: vendas, estoque, compras, financeiro, relatórios e auditoria."))
                .addSecurityItem(new SecurityRequirement().addList("bearerAuth"))
                .components(new Components().addSecuritySchemes("bearerAuth",
                        new SecurityScheme().type(SecurityScheme.Type.HTTP).scheme("bearer").bearerFormat("JWT")));
    }

    @Bean
    public GroupedOpenApi grupoAuth() {
        return GroupedOpenApi.builder().group("auth-usuarios").pathsToMatch("/api/auth/**", "/api/usuarios/**").build();
    }

    @Bean
    public GroupedOpenApi grupoCadastros() {
        return GroupedOpenApi.builder().group("cadastros").pathsToMatch("/api/clientes/**", "/api/fornecedores/**").build();
    }

    @Bean
    public GroupedOpenApi grupoProdutos() {
        return GroupedOpenApi.builder().group("produtos-estoque").pathsToMatch("/api/produtos/**", "/api/estoque/**").build();
    }

    @Bean
    public GroupedOpenApi grupoPedidos() {
        return GroupedOpenApi.builder().group("pedidos-compras").pathsToMatch("/api/pedidos/**", "/api/compras/**").build();
    }

    @Bean
    public GroupedOpenApi grupoFinanceiro() {
        return GroupedOpenApi.builder().group("financeiro").pathsToMatch("/api/financeiro/**").build();
    }

    @Bean
    public GroupedOpenApi grupoRelatorios() {
        return GroupedOpenApi.builder().group("dashboard-relatorios-auditoria")
                .pathsToMatch("/api/dashboard/**", "/api/relatorios/**", "/api/auditoria/**").build();
    }
}
