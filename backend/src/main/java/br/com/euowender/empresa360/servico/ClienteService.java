package br.com.euowender.empresa360.servico;

import br.com.euowender.empresa360.dominio.Cliente;
import br.com.euowender.empresa360.dominio.TipoPessoa;
import br.com.euowender.empresa360.dto.PessoaDtos.EnderecoDTO;
import br.com.euowender.empresa360.dto.PessoaDtos.PessoaRequest;
import br.com.euowender.empresa360.dto.PessoaDtos.PessoaResponse;
import br.com.euowender.empresa360.excecao.ConflitoException;
import br.com.euowender.empresa360.excecao.NaoEncontradoException;
import br.com.euowender.empresa360.excecao.RegraNegocioException;
import br.com.euowender.empresa360.repositorio.ClienteRepository;
import br.com.euowender.empresa360.validacao.DocumentoUtil;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDateTime;

@Service
public class ClienteService {

    private final ClienteRepository clientes;
    private final AuditoriaService auditoria;
    private final Clock relogio;

    public ClienteService(ClienteRepository clientes, AuditoriaService auditoria, Clock relogio) {
        this.clientes = clientes;
        this.auditoria = auditoria;
        this.relogio = relogio;
    }

    static void validarTipoDocumento(TipoPessoa tipo, String documentoDigitos) {
        if (tipo == TipoPessoa.FISICA && documentoDigitos.length() != 11) {
            throw new RegraNegocioException("Pessoa física deve informar um CPF (11 dígitos).");
        }
        if (tipo == TipoPessoa.JURIDICA && documentoDigitos.length() != 14) {
            throw new RegraNegocioException("Pessoa jurídica deve informar um CNPJ (14 dígitos).");
        }
    }

    @Transactional(readOnly = true)
    public Page<PessoaResponse> listar(String busca, Pageable pageable) {
        return clientes.buscar(busca, pageable).map(ClienteService::paraResponse);
    }

    @Transactional(readOnly = true)
    public PessoaResponse buscarPorId(Long id) {
        return paraResponse(buscar(id));
    }

    @Transactional
    public PessoaResponse criar(PessoaRequest req, String autor) {
        String documento = DocumentoUtil.apenasDigitos(req.documento());
        validarTipoDocumento(req.tipoPessoa(), documento);
        if (clientes.existsByDocumento(documento)) {
            throw new ConflitoException("Já existe cliente com o documento informado.");
        }
        Cliente salvo = clientes.save(new Cliente(req.nome().trim(), documento, req.tipoPessoa(),
                req.email(), req.telefone(),
                req.endereco() == null ? null : req.endereco().paraEntidade(), LocalDateTime.now(relogio)));
        auditoria.registrar("Cliente", salvo.getId(), "CRIACAO", "Cliente " + salvo.getNome() + " criado", autor);
        return paraResponse(salvo);
    }

    @Transactional
    public PessoaResponse atualizar(Long id, PessoaRequest req, String autor) {
        Cliente cliente = buscar(id);
        String documento = DocumentoUtil.apenasDigitos(req.documento());
        validarTipoDocumento(req.tipoPessoa(), documento);
        if (clientes.existsByDocumentoAndIdNot(documento, id)) {
            throw new ConflitoException("Já existe cliente com o documento informado.");
        }
        cliente.setNome(req.nome().trim());
        cliente.setDocumento(documento);
        cliente.setTipoPessoa(req.tipoPessoa());
        cliente.setEmail(req.email());
        cliente.setTelefone(req.telefone());
        cliente.setEndereco(req.endereco() == null ? null : req.endereco().paraEntidade());
        auditoria.registrar("Cliente", id, "ATUALIZACAO", "Cliente " + cliente.getNome() + " atualizado", autor);
        return paraResponse(cliente);
    }

    /** Soft delete: inativa o cliente sem apagar o histórico. */
    @Transactional
    public void inativar(Long id, String autor) {
        Cliente cliente = buscar(id);
        cliente.setAtivo(false);
        auditoria.registrar("Cliente", id, "INATIVACAO", "Cliente " + cliente.getNome() + " inativado", autor);
    }

    public Cliente buscar(Long id) {
        return clientes.findById(id)
                .orElseThrow(() -> new NaoEncontradoException("Cliente " + id + " não encontrado."));
    }

    public static PessoaResponse paraResponse(Cliente c) {
        return new PessoaResponse(c.getId(), c.getNome(), c.getDocumento(), c.getTipoPessoa(),
                c.getEmail(), c.getTelefone(), EnderecoDTO.de(c.getEndereco()), c.isAtivo(), c.getCriadoEm());
    }
}
