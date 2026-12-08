package br.com.euowender.empresa360.integracao;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class UsuarioControllerTest extends BaseTest {

    @Test
    void adminCriaUsuarioQueConsegueLogar() throws Exception {
        mvc.perform(comToken(post("/api/usuarios"), tokenAdmin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nome\":\"Novo Vendedor\",\"email\":\"novo@test.local\",\"senha\":\"nova123\",\"papel\":\"VENDEDOR\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.papel").value("VENDEDOR"))
                .andExpect(jsonPath("$.ativo").value(true));
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"novo@test.local\",\"senha\":\"nova123\"}"))
                .andExpect(status().isOk());
    }

    @Test
    void emailDuplicadoRetorna409() throws Exception {
        mvc.perform(comToken(post("/api/usuarios"), tokenAdmin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nome\":\"Outro\",\"email\":\"admin@test.local\",\"senha\":\"senha123\",\"papel\":\"ADMIN\"}"))
                .andExpect(status().isConflict());
    }

    @Test
    void senhaCurtaRetorna400() throws Exception {
        mvc.perform(comToken(post("/api/usuarios"), tokenAdmin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nome\":\"X\",\"email\":\"x@test.local\",\"senha\":\"123\",\"papel\":\"ADMIN\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void atualizaNomeEPapel() throws Exception {
        MvcResult r = mvc.perform(comToken(post("/api/usuarios"), tokenAdmin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nome\":\"Antes\",\"email\":\"antes@test.local\",\"senha\":\"senha123\",\"papel\":\"VENDEDOR\"}"))
                .andExpect(status().isCreated()).andReturn();
        long id = ((Number) JsonPath.read(r.getResponse().getContentAsString(), "$.id")).longValue();
        mvc.perform(comToken(put("/api/usuarios/" + id), tokenAdmin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nome\":\"Depois\",\"email\":\"antes@test.local\",\"papel\":\"ESTOQUE\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nome").value("Depois"))
                .andExpect(jsonPath("$.papel").value("ESTOQUE"));
        // senha antiga continua válida
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"antes@test.local\",\"senha\":\"senha123\"}"))
                .andExpect(status().isOk());
    }

    @Test
    void trocaSenhaNaAtualizacao() throws Exception {
        MvcResult r = mvc.perform(comToken(post("/api/usuarios"), tokenAdmin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nome\":\"Troca\",\"email\":\"troca@test.local\",\"senha\":\"senha123\",\"papel\":\"VENDEDOR\"}"))
                .andExpect(status().isCreated()).andReturn();
        long id = ((Number) JsonPath.read(r.getResponse().getContentAsString(), "$.id")).longValue();
        mvc.perform(comToken(put("/api/usuarios/" + id), tokenAdmin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nome\":\"Troca\",\"email\":\"troca@test.local\",\"senha\":\"outra456\",\"papel\":\"VENDEDOR\"}"))
                .andExpect(status().isOk());
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"troca@test.local\",\"senha\":\"senha123\"}"))
                .andExpect(status().isUnauthorized());
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"troca@test.local\",\"senha\":\"outra456\"}"))
                .andExpect(status().isOk());
    }

    @Test
    void listaUsuariosPaginada() throws Exception {
        mvc.perform(comToken(get("/api/usuarios?size=2"), tokenAdmin))
                .andExpect(jsonPath("$.content.length()").value(2))
                .andExpect(jsonPath("$.totalElements").value(4));
    }

    @Test
    void usuarioInexistenteRetorna404() throws Exception {
        mvc.perform(comToken(put("/api/usuarios/99999"), tokenAdmin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nome\":\"X\",\"email\":\"x@test.local\",\"papel\":\"ADMIN\"}"))
                .andExpect(status().isNotFound());
    }
}
