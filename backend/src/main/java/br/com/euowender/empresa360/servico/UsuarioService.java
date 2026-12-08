package br.com.euowender.empresa360.servico;

import br.com.euowender.empresa360.dominio.Usuario;
import br.com.euowender.empresa360.dto.UsuarioDtos.UsuarioRequest;
import br.com.euowender.empresa360.dto.UsuarioDtos.UsuarioResponse;
import br.com.euowender.empresa360.dto.UsuarioDtos.UsuarioUpdateRequest;
import br.com.euowender.empresa360.excecao.ConflitoException;
import br.com.euowender.empresa360.excecao.NaoEncontradoException;
import br.com.euowender.empresa360.repositorio.UsuarioRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDateTime;

@Service
public class UsuarioService {

    private final UsuarioRepository usuarios;
    private final PasswordEncoder passwordEncoder;
    private final AuditoriaService auditoria;
    private final Clock relogio;

    public UsuarioService(UsuarioRepository usuarios, PasswordEncoder passwordEncoder,
                          AuditoriaService auditoria, Clock relogio) {
        this.usuarios = usuarios;
        this.passwordEncoder = passwordEncoder;
        this.auditoria = auditoria;
        this.relogio = relogio;
    }

    @Transactional(readOnly = true)
    public Page<UsuarioResponse> listar(Pageable pageable) {
        return usuarios.findAll(pageable).map(UsuarioService::paraResponse);
    }

    @Transactional
    public UsuarioResponse criar(UsuarioRequest req, String autor) {
        if (usuarios.existsByEmailIgnoreCase(req.email())) {
            throw new ConflitoException("Já existe usuário com o e-mail " + req.email() + ".");
        }
        Usuario salvo = usuarios.save(new Usuario(req.nome().trim(), req.email().trim().toLowerCase(),
                passwordEncoder.encode(req.senha()), req.papel(), LocalDateTime.now(relogio)));
        auditoria.registrar("Usuario", salvo.getId(), "CRIACAO", "Usuário " + salvo.getEmail() + " criado", autor);
        return paraResponse(salvo);
    }

    @Transactional
    public UsuarioResponse atualizar(Long id, UsuarioUpdateRequest req, String autor) {
        Usuario usuario = buscar(id);
        if (usuarios.existsByEmailIgnoreCaseAndIdNot(req.email(), id)) {
            throw new ConflitoException("Já existe usuário com o e-mail " + req.email() + ".");
        }
        usuario.setNome(req.nome().trim());
        usuario.setEmail(req.email().trim().toLowerCase());
        usuario.setPapel(req.papel());
        if (req.senha() != null && !req.senha().isBlank()) {
            usuario.setSenhaHash(passwordEncoder.encode(req.senha()));
        }
        auditoria.registrar("Usuario", id, "ATUALIZACAO", "Usuário " + usuario.getEmail() + " atualizado", autor);
        return paraResponse(usuario);
    }

    @Transactional
    public UsuarioResponse definirAtivo(Long id, boolean ativo, String autor) {
        Usuario usuario = buscar(id);
        usuario.setAtivo(ativo);
        auditoria.registrar("Usuario", id, ativo ? "ATIVACAO" : "DESATIVACAO",
                "Usuário " + usuario.getEmail() + (ativo ? " ativado" : " desativado"), autor);
        return paraResponse(usuario);
    }

    private Usuario buscar(Long id) {
        return usuarios.findById(id)
                .orElseThrow(() -> new NaoEncontradoException("Usuário " + id + " não encontrado."));
    }

    public static UsuarioResponse paraResponse(Usuario u) {
        return new UsuarioResponse(u.getId(), u.getNome(), u.getEmail(), u.getPapel(), u.isAtivo(), u.getCriadoEm());
    }
}
