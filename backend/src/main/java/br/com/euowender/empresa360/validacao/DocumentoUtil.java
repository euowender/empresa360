package br.com.euowender.empresa360.validacao;

/** Validação de CPF e CNPJ com dígito verificador (módulo 11). */
public final class DocumentoUtil {

    private DocumentoUtil() {}

    public static String apenasDigitos(String valor) {
        return valor == null ? "" : valor.replaceAll("\\D", "");
    }

    public static boolean cpfValido(String valor) {
        String cpf = apenasDigitos(valor);
        if (cpf.length() != 11 || cpf.chars().distinct().count() == 1) return false;
        return digito(cpf, 9, 10) == cpf.charAt(9) - '0'
                && digito(cpf, 10, 11) == cpf.charAt(10) - '0';
    }

    public static boolean cnpjValido(String valor) {
        String cnpj = apenasDigitos(valor);
        if (cnpj.length() != 14 || cnpj.chars().distinct().count() == 1) return false;
        return digito(cnpj, 12, 5) == cnpj.charAt(12) - '0'
                && digito(cnpj, 13, 6) == cnpj.charAt(13) - '0';
    }

    public static boolean documentoValido(String valor) {
        String d = apenasDigitos(valor);
        if (d.length() == 11) return cpfValido(d);
        if (d.length() == 14) return cnpjValido(d);
        return false;
    }

    private static int digito(String doc, int tamanho, int pesoInicial) {
        int soma = 0;
        int peso = pesoInicial;
        for (int i = 0; i < tamanho; i++) {
            soma += (doc.charAt(i) - '0') * peso;
            peso--;
            if (peso < 2) peso = 9;
        }
        int resto = soma % 11;
        return resto < 2 ? 0 : 11 - resto;
    }
}
