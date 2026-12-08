// Validações de cliente: CPF/CNPJ (dígitos verificadores), e-mail e campos.

export function onlyDigits(v) {
  return String(v || '').replace(/\D/g, '');
}

function allSame(d) {
  return /^(\d)\1+$/.test(d);
}

export function isValidCPF(cpf) {
  const d = onlyDigits(cpf);
  if (d.length !== 11 || allSame(d)) return false;
  const calc = (slice) => {
    let sum = 0;
    for (let i = 0; i < slice.length; i += 1) sum += Number(slice[i]) * (slice.length + 1 - i);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };
  return calc(d.slice(0, 9)) === Number(d[9]) && calc(d.slice(0, 10)) === Number(d[10]);
}

export function isValidCNPJ(cnpj) {
  const d = onlyDigits(cnpj);
  if (d.length !== 14 || allSame(d)) return false;
  const calc = (slice, weights) => {
    let sum = 0;
    for (let i = 0; i < slice.length; i += 1) sum += Number(slice[i]) * weights[i];
    const rest = sum % 11;
    return rest < 2 ? 0 : 11 - rest;
  };
  const w1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const w2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  return calc(d.slice(0, 12), w1) === Number(d[12]) && calc(d.slice(0, 13), w2) === Number(d[13]);
}

/** Documento válido conforme o tipo de pessoa (FISICA → CPF, JURIDICA → CNPJ). */
export function isValidDocumento(doc, tipoPessoa) {
  return tipoPessoa === 'JURIDICA' ? isValidCNPJ(doc) : isValidCPF(doc);
}

export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
}

/** Valida o formulário de pessoa (cliente/fornecedor). Retorna mapa campo→erro. */
export function validatePessoa(form) {
  const erros = {};
  if (!form.nome || form.nome.trim().length < 2) erros.nome = 'Informe o nome (mínimo 2 caracteres).';
  const doc = onlyDigits(form.documento);
  if (!doc) {
    erros.documento = form.tipoPessoa === 'JURIDICA' ? 'Informe o CNPJ.' : 'Informe o CPF.';
  } else if (!isValidDocumento(doc, form.tipoPessoa)) {
    erros.documento = form.tipoPessoa === 'JURIDICA' ? 'CNPJ inválido. Confira os dígitos.' : 'CPF inválido. Confira os dígitos.';
  }
  if (form.email && !isValidEmail(form.email)) erros.email = 'E-mail inválido.';
  return erros;
}
