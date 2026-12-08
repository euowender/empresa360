package br.com.euowender.empresa360.servico;

import br.com.euowender.empresa360.dominio.Fornecedor;
import br.com.euowender.empresa360.dto.PessoaDtos.EnderecoDTO;
import br.com.euowender.empresa360.dto.PessoaDtos.PessoaRequest;
import br.com.euowender.empresa360.dto.PessoaDtos.PessoaResponse;
import br.com.euowender.empresa360.excecao.ConflitoException;
import br.com.euowender.empresa360.excecao.NaoEncontradoException;
import br.com.euowender.empresa360.repositorio.FornecedorRepository;
import br.com.euowender.empresa360.validacao.DocumentoUtil;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDateTime;

@Service
public class FornecedorService {

    private final FornecedorRepository fornecedores;
    private final AuditoriaService auditoria;
    private final Clock relogio;

    public FornecedorService(FornecedorRepository fornecedores, AuditoriaService auditoria, Clock relogio) {
        this.fornecedores = fornecedores;
        this.auditoria = auditoria;
        this.relogio = relogio;
    }

    @Transactional(readOnly = true)
    public Page<PessoaResponse> listar(String busca, Pageable pageable) {
        return fornecedores.buscar(busca, pageable).map(FornecedorService::paraResponse);
    }

    @Transactional(readOnly = true)
    public PessoaResponse buscarPorId(Long id) {
        return paraResponse(buscar(id));
    }

    @Transactional
    public PessoaResponse criar(PessoaRequest req, String autor) {
        String documento = DocumentoUtil.apenasDigitos(req.documento());
        ClienteService.validarTipoDocumento(req.tipoPessoa(), documento);
        if (fornecedores.existsByDocumento(documento)) {
            throw new ConflitoException("Já existe fornecedor com o documento informado.");
        }
        Fornecedor salvo = fornecedores.save(new Fornecedor(req.nome().trim(), documento, req.tipoPessoa(),
                req.email(), req.telefone(),
                req.endereco() == null ? null : req.endereco().paraEntidade(), LocalDateTime.now(relogio)));
        auditoria.registrar("Fornecedor", salvo.getId(), "CRIACAO", "Fornecedor " + salvo.getNome() + " criado", autor);
        return paraResponse(salvo);
    }

    @Transactional
    public PessoaResponse atualizar(Long id, PessoaRequest req, String autor) {
        Fornecedor fornecedor = buscar(id);
        String documento = DocumentoUtil.apenasDigitos(req.documento());
        ClienteService.validarTipoDocumento(req.tipoPessoa(), documento);
        if (fornecedores.existsByDocumentoAndIdNot(documento, id)) {
            throw new ConflitoException("Já existe fornecedor com o documento informado.");
        }
        fornecedor.setNome(req.nome().trim());
        fornecedor.setDocumento(documento);
        fornecedor.setTipoPessoa(req.tipoPessoa());
        fornecedor.setEmail(req.email());
        fornecedor.setTelefone(req.telefone());
        fornecedor.setEndereco(req.endereco() == null ? null : req.endereco().paraEntidade());
        auditoria.registrar("Fornecedor", id, "ATUALIZACAO", "Fornecedor " + fornecedor.getNome() + " atualizado", autor);
        return paraResponse(fornecedor);
    }

    @Transactional
    public void inativar(Long id, String autor) {
        Fornecedor fornecedor = buscar(id);
        fornecedor.setAtivo(false);
        auditoria.registrar("Fornecedor", id, "INATIVACAO", "Fornecedor " + fornecedor.getNome() + " inativado", autor);
    }

    public Fornecedor buscar(Long id) {
        return fornecedores.findById(id)
                .orElseThrow(() -> new NaoEncontradoException("Fornecedor " + id + " não encontrado."));
    }

    public static PessoaResponse paraResponse(Fornecedor f) {
        return new PessoaResponse(f.getId(), f.getNome(), f.getDocumento(), f.getTipoPessoa(),
                f.getEmail(), f.getTelefone(), EnderecoDTO.de(f.getEndereco()), f.isAtivo(), f.getCriadoEm());
    }
}
